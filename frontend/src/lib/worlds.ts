import { packOf } from "./packs";

/** Six seeded medicines lead the home page. Their colours live in styles.css as .world-1 to .world-6. */
export const WORLDS = [
  { id: 1, word: "Paracetamol", title: "See who has it in stock", line: "Search one medicine and compare the counted shelf at every pharmacy.", name: "Paradexo 500", generic_name: "Paracetamol", form: "Tablet, strip of 15", category: "Pain relief" },
  { id: 5, word: "Amoxicillin", title: "Know before it expires", line: "Batches within 60 days of their date are flagged before they reach a customer.", name: "Amoxanel 500", generic_name: "Amoxicillin", form: "Capsule, strip of 10", category: "Antibiotic" },
  { id: 15, word: "Insulin", title: "Reorder before it runs out", line: "Set a level for each medicine. Stock at or under it moves to the attention list.", name: "Insuvela Glargine", generic_name: "Insulin glargine", form: "Cartridge, 3 ml", category: "Diabetes" },
  { id: 28, word: "Salbutamol", title: "Check before you walk", line: "Hours, address and today’s shelf sit on one public page.", name: "Salbunova Inhaler", generic_name: "Salbutamol", form: "Inhaler, 200 doses", category: "Respiratory" },
  { id: 31, word: "Clotrimazole", title: "Count the shelf once a week", line: "Staff type what they see. The differences are worked out for them.", name: "Clotrimela Cream", generic_name: "Clotrimazole", form: "Cream, 30 g tube", category: "Skin and eye" },
  { id: 23, word: "Oral salts", title: "One label opens the shelf", line: "Print the QR label for the door. Customers scan it to see what is inside.", name: "Rehydra Demo Salts", generic_name: "Oral rehydration salts", form: "Sachet, 21 g", category: "Digestive" },
].map((w) => ({ ...w, pack: packOf(w) }));
