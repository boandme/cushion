/** In the monospace figures a comma takes a whole cell ("$3 ,726" at larger sizes); pull it in. */
export const tightCommas = (t: string) => t.split(",").flatMap((part, i) => (i ? [<span key={i} className="-mx-[0.2em]">,</span>, part] : [part]));
