import { PACK_COLORS, pictureOf } from "../lib/packs";

/** A rendered pack on its category colour. Decorative: the name always sits beside it. */
export function MedicinePicture({ medicine, className = "size-14" }: { medicine: { id: number; category: string }; className?: string }) {
  const src = pictureOf(medicine.id), color = PACK_COLORS[medicine.category]?.[0];
  return <span aria-hidden className={`grid shrink-0 place-items-center overflow-hidden rounded-[10px] bg-paper-3 ${className}`} style={{ backgroundColor: color }}>{src && <img src={src} alt="" width={900} height={900} loading="lazy" className="size-full scale-110 object-contain" />}</span>;
}
