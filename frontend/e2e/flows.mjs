/**
 * Every major workflow, in a real browser. The same script runs against the full stack and
 * the browser-only demo build, which is what keeps the two APIs honest with each other.
 *   node e2e/flows.mjs http://localhost:5173/      (backend with freshly seeded data)
 *   node e2e/flows.mjs http://localhost:4173/mediconnect/
 */
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://localhost:5173/";
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? "msedge" });
const run = Date.now().toString(36).toUpperCase(), problems = [];
let passed = 0;

async function flow(name, test) {
  const context = await browser.newContext({ viewport: { width: 1360, height: 900 }, acceptDownloads: true });
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  page.on("pageerror", (e) => problems.push(`${name}: ${e.message}`));
  const go = (path) => page.goto(base + path);
  const signIn = async (role) => { await go("login"); await page.getByRole("button", { name: `Sign in as ${role}` }).click(); await page.waitForURL(role === "Customer" ? "**/account" : "**/app"); };
  const toast = (text) => page.getByRole("status").getByText(text).waitFor();
  try { await test({ page, go, signIn, toast }); passed++; console.log(`ok    ${name}`); }
  catch (e) { problems.push(`${name}: ${e.message.split("\n").slice(0, 4).join(" ")}`); console.log(`FAIL  ${name}`); }
  await context.close();
}
const openDialog = (page) => page.locator("dialog[open]");

// Read-only flows do not touch each other, so three run at a time
const queue = [
  () => flow("visitor looks up stock and opens a profile", async ({ page, go }) => {
    await go("");
    await page.getByLabel("Medicine or generic name").fill("metformin");
    await page.getByText("Metforia 500").waitFor();
    await page.getByRole("region", { name: "Check stock" }).getByRole("link", { name: "HealthPlus Pharmacy" }).click();
    await page.getByRole("heading", { level: 1, name: "HealthPlus Pharmacy" }).waitFor();
    await page.getByText("DEMO DATA.", { exact: true }).waitFor();
    await page.getByRole("img", { name: /QR code/ }).waitFor();
    assert.ok((await page.getByText("DEMO-DL-NOI-1002").count()) >= 2);
    await go("pharmacies/not-a-pharmacy");
    await page.getByText("No pharmacy at this address").waitFor();
  }),
  () => flow("visitor turns the tray and carries a medicine to the counter", async ({ page, go }) => {
    await go("");
    await page.locator(".hero-canvas.opacity-100").waitFor({ state: "attached" }); // the 3D stage is live
    await page.getByRole("button", { name: "Pause motion" }).click();
    await page.getByRole("button", { name: "Insulin", exact: true }).click();
    await page.getByRole("heading", { level: 1, name: "Reorder before it runs out" }).waitFor();
    await page.mouse.move(680, 420); await page.mouse.down(); await page.mouse.move(200, 420, { steps: 8 }); await page.mouse.up();
    await page.getByRole("heading", { level: 1, name: "Check before you walk" }).waitFor();
    await page.getByRole("button", { name: "Find salbutamol" }).click();
    await page.getByRole("region", { name: "Check stock" }).getByText("Salbunova Inhaler").waitFor();
  }),
  () => flow("visitor searches, filters and sorts the catalogue", async ({ page, go }) => {
    await go("medicines?category=Diabetes");
    await page.getByText("1 to 4 of 4").waitFor();
    await page.getByRole("searchbox").fill("zzz");
    await page.getByText("Nothing matches").waitFor();
    await page.getByRole("button", { name: "Clear search and filters" }).click();
    await page.getByText("1 to 12 of").waitFor();
    await page.getByRole("button", { name: "MRP (demo)" }).click();
    await page.getByRole("button", { name: "MRP (demo)" }).click();
    await page.locator("tbody tr").first().getByText("Insuvela Glargine").waitFor();
    await page.locator("tbody tr").first().getByRole("button").first().click();
    await openDialog(page).getByText("Where to find it").waitFor();
    await page.keyboard.press("Escape");
    await openDialog(page).waitFor({ state: "detached" });
  }),
  () => flow("directory filters by city", async ({ page, go }) => {
    await go("pharmacies");
    await page.getByLabel("City").selectOption("Ghaziabad");
    await page.getByText("1 pharmacy", { exact: true }).waitFor();
  }),
  () => flow("signed-out and customer visitors cannot open the dashboard", async ({ page, go, signIn }) => {
    await go("app/inventory");
    await page.waitForURL("**/login");
    await signIn("Customer");
    await go("app/inventory");
    await page.waitForURL("**/account");
  }),
  () => flow("staff see limited controls", async ({ page, go, signIn }) => {
    await signIn("Pharmacy staff");
    await page.getByRole("link", { name: "Inventory" }).click();
    await page.getByRole("button", { name: /^Edit / }).first().click();
    assert.equal(await openDialog(page).getByLabel("Reorder level").isDisabled(), true);
    assert.equal(await openDialog(page).getByLabel("Units on the shelf").isDisabled(), false);
    await page.keyboard.press("Escape");
    assert.equal(await page.getByRole("button", { name: "Add stock" }).count(), 0);
    assert.equal(await page.getByRole("link", { name: "Audit log" }).count(), 0);
    await go("app/team");
    await page.waitForURL("**/app");
  }),
  () => flow("owner sees one pharmacy only", async ({ page, go, signIn }) => {
    await signIn("Pharmacy owner");
    await go("app/pharmacies");
    await page.getByText("1 to 1 of 1").waitFor();
    await page.getByRole("button", { name: /^Edit / }).click();
    assert.equal(await openDialog(page).getByLabel("Demo licence number").isDisabled(), true);
  }),
  () => flow("wrong password and empty form are explained", async ({ page, go }) => {
    await go("login");
    const form = page.locator("form");
    await form.getByRole("button", { name: "Sign in" }).click();
    assert.equal(await form.getByText("Fill this in").count(), 2);
    await form.getByLabel("Email").fill("admin@mediconnect.example");
    await form.getByLabel("Password").fill("not-the-password");
    await form.getByRole("button", { name: "Sign in" }).click();
    await form.getByText("That email and password do not match").waitFor();
  }),
  () => flow("QR code and CSV download", async ({ page, go, signIn }) => {
    await signIn("Super admin");
    await go("app/qr-codes");
    await page.getByLabel("Pharmacy").selectOption({ label: "Aarogya Pharmacy" });
    for (const kind of ["PNG", "SVG"]) {
      const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: kind }).click()]);
      assert.equal(file.suggestedFilename(), `aarogya-pharmacy-demo-qr.${kind.toLowerCase()}`);
    }
    await go("app/reports");
    const button = page.getByRole("button", { name: "All stock CSV" });
    const [csv] = await Promise.all([page.waitForEvent("download"), button.click()]);
    assert.match(csv.suggestedFilename(), /^mediconnect-demo-stock-/);
  }),
  () => flow("phone menu works by keyboard", async ({ page, go }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await go("");
    await page.getByRole("button", { name: "Open menu" }).focus();
    await page.keyboard.press("Enter");
    await page.getByRole("link", { name: "How it works" }).first().waitFor();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Open menu" }).waitFor();
  }),
];
await Promise.all([0, 1, 2].map(async () => { while (queue.length) await queue.shift()(); }));

// These change data, so they run one after another
await flow("customer registers, saves a pharmacy, changes password", async ({ page, go, toast }) => {
  await go("register");
  await page.getByLabel("Your name").fill("Test Visitor");
  await page.getByLabel("Email").fill(`${run}@visitor.example`);
  await page.getByLabel("Password").fill("short");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByText("Use at least 10 characters").waitFor();
  await page.getByLabel("Password").fill("a-long-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL("**/account");
  await go("pharmacies/medlife-medical-hall");
  await page.getByRole("button", { name: "Save pharmacy" }).click();
  await toast("saved to your account");
  await go("account");
  await page.getByRole("link", { name: "MedLife Medical Hall" }).waitFor();
  await page.getByLabel("Current password").fill("a-long-password");
  await page.getByLabel("New password").fill("another-long-one");
  await page.getByRole("button", { name: "Change password" }).click();
  await toast("Password changed");
  await page.reload();
  await page.getByRole("link", { name: "MedLife Medical Hall" }).waitFor();
});

await flow("admin creates, edits and deletes a pharmacy with stock", async ({ page, go, signIn, toast }) => {
  await signIn("Super admin");
  await go("app/pharmacies");
  await page.getByRole("button", { name: "Add pharmacy" }).click();
  const d = openDialog(page), name = `Test Store ${run}`;
  for (const [label, value] of [["Pharmacy name", name], ["City", "Noida"], ["Address", "1 Sample Road"], ["Phone", "+91 00000 00999"], ["Email", "t@store.example"], ["Opening hours", "9 to 9"], ["Demo licence number", "20B/12345"], ["Licence holder (fictional)", "Nobody Real"], ["Valid until", "2031-01-01"]]) await d.getByLabel(label).fill(value);
  await d.getByRole("button", { name: "Add pharmacy" }).click();
  await d.getByText("Start with DEMO-DL-, so").waitFor();
  await d.getByLabel("Demo licence number").fill(`DEMO-DL-${run}`);
  await d.getByRole("button", { name: "Add pharmacy" }).click();
  await toast(`${name} added`);
  await page.getByRole("link", { name: `Open the ${name} public page` }).click();
  await page.getByText("Nothing on the shelf yet").waitFor();

  await go("app/medicines");
  await page.getByRole("button", { name: "Add medicine" }).click();
  for (const [label, value] of [["Medicine name (fictional brand)", `Testol ${run}`], ["Generic name", "Testol"], ["Composition", "Testol 10 mg"], ["Manufacturer (fictional)", "Demo Labs"], ["Category", "Heart"], ["Pack", "Tablet"], ["MRP in rupees", "12.50"]]) await d.getByLabel(label).fill(value);
  await d.getByRole("button", { name: "Add medicine" }).click();
  await toast(`Testol ${run} saved`);

  await go("app/inventory");
  await page.getByRole("button", { name: "Add stock" }).click();
  await d.getByLabel("Pharmacy").selectOption({ label: name });
  await d.getByLabel("Medicine").selectOption({ label: `Testol ${run}` });
  for (const [label, value] of [["Batch number", "DEMO-B1"], ["Expiry date", "2031-01-01"], ["Units on the shelf", "5"], ["Reorder level", "10"]]) await d.getByLabel(label).fill(value);
  await d.getByRole("button", { name: "Add stock" }).click();
  await toast("Stock added");
  await page.getByRole("searchbox").fill(`Testol ${run}`);
  await page.locator("tbody tr").filter({ hasText: `Testol ${run}` }).getByText("Low stock").waitFor();

  await go(`app/medicines?q=${run}`);
  await page.getByRole("button", { name: `Delete Testol ${run}` }).click();
  await d.getByRole("button", { name: "Delete medicine" }).click();
  await d.getByText("Pharmacies still stock this medicine").waitFor();
  await d.getByRole("button", { name: "Keep it" }).click();
  await go("app/pharmacies");
  await page.getByRole("button", { name: `Delete ${name}` }).click();
  await d.getByRole("button", { name: "Delete pharmacy" }).click();
  await toast(`${name} deleted`);
  await go(`app/medicines?q=${run}`);
  await page.getByRole("button", { name: `Delete Testol ${run}` }).click();
  await d.getByRole("button", { name: "Delete medicine" }).click();
  await toast(`Testol ${run} deleted`);
});

await flow("staff count reaches the public page and the audit log", async ({ page, go, signIn, toast }) => {
  await signIn("Pharmacy staff");
  await go("app/weekly-count");
  const box = page.getByLabel("Paradexo 500"), next = Number(await box.inputValue()) === 88 ? "89" : "88";
  await box.fill("-4");
  await page.getByRole("button", { name: "Submit count" }).click();
  await page.getByText("Enter a whole number, 0 or more").waitFor();
  await box.fill(next);
  await page.getByText("1 changed").waitFor();
  await page.getByRole("button", { name: "Submit count" }).click();
  await toast("Count saved");
  await page.getByText("Dev Tomar, 1 change").first().waitFor();
  await go("pharmacies/citycare-medical-store?q=Paradexo");
  await page.locator("tbody").getByText(next, { exact: true }).waitFor();
  await page.getByRole("button", { name: "Sign out" }).first().click();
  await signIn("Pharmacy owner");
  await go("app/audit-log");
  await page.locator("tbody tr").first().getByText("Dev Tomar").waitFor();
  await page.locator("tbody tr").first().getByText(/lines checked, 1 changed/).waitFor();
});

await flow("owner adds a pharmacist and a staff account, then switches it off", async ({ page, go, signIn, toast }) => {
  await signIn("Pharmacy owner");
  await go("app/pharmacists");
  const d = openDialog(page);
  await page.getByRole("button", { name: "Add pharmacist" }).click();
  await d.getByLabel("Name (fictional)").fill(`Person ${run}`);
  await d.getByLabel("Demo registration number").fill("DEMO-RPH-2001");
  await d.getByLabel("Qualification").fill("B.Pharm");
  await d.getByLabel("Shift").selectOption("Night");
  await d.getByRole("button", { name: "Add pharmacist" }).click();
  await d.getByText("already used").waitFor();
  await d.getByLabel("Demo registration number").fill(`DEMO-RPH-${run}`);
  await d.getByRole("button", { name: "Add pharmacist" }).click();
  await toast(`Person ${run} saved`);
  await page.getByRole("button", { name: `Remove Person ${run}` }).click();
  await d.getByRole("button", { name: "Remove pharmacist" }).click();
  await toast("removed");

  await go("app/team");
  await page.getByRole("button", { name: "Add account" }).click();
  await d.getByLabel("Name").fill(`Staff ${run}`);
  await d.getByLabel("Email").fill(`staff-${run}@x.example`);
  await d.getByLabel("Role").selectOption("staff");
  await d.getByLabel("First password").fill("first-password");
  await d.getByRole("button", { name: "Add account" }).click();
  await toast("can sign in now");
  await page.getByRole("button", { name: `Switch off Staff ${run}` }).click();
  await d.getByRole("button", { name: "Switch off sign-in" }).click();
  await toast("switched off");
  await page.getByRole("button", { name: `Switch on Staff ${run}` }).waitFor();
});

await flow("support message reaches the admin inbox", async ({ page, go, signIn }) => {
  await go("contact");
  await page.getByLabel("Your name").fill("Test Visitor");
  await page.getByLabel("Email").fill("v@visitor.example");
  await page.getByLabel("Topic").selectOption("Something else");
  await page.getByRole("textbox", { name: "Message" }).fill(`Hello from ${run}`);
  await page.getByRole("button", { name: "Send message" }).click();
  await page.getByText("Your message is in the inbox").waitFor();
  await signIn("Super admin");
  await go("app/messages");
  const row = page.locator("li").filter({ hasText: run });
  await row.getByRole("button", { name: "Mark resolved" }).click();
  await row.getByRole("button", { name: "Reopen" }).waitFor();
});

await browser.close();
console.log(`${passed} passed`);
if (problems.length) { console.error(problems.join("\n")); process.exit(1); }
