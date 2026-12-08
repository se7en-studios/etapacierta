// Prepara el texto del parte para leerlo en voz alta: expande las unidades y abreviaturas del oficio
// y deja los números como se dicen. Es una transformación fija (sin IA), así el audio dice lo mismo
// que el texto que ya verificó la app.
const NUM = '(\\d+(?:,\\d+)?)';
const FIN = '(?![\\p{L}\\d])'; // la unidad termina ahí (no es el comienzo de otra palabra)

// [unidad tal como se escribe, singular, plural]
const UNIDADES = [
  ['h', 'hora', 'horas'],
  ['min', 'minuto', 'minutos'],
  ['s', 'segundo', 'segundos'],
  ['t', 'tonelada', 'toneladas'],
  ['m³', 'metro cúbico', 'metros cúbicos'],
  ['m3', 'metro cúbico', 'metros cúbicos'],
  ['bpm', 'barril por minuto', 'barriles por minuto'],
  ['ppa', 'libra por galón', 'libras por galón'],
];

export function paraVoz(texto) {
  let t = String(texto ?? '');
  // 10.460 -> 10460 (punto de miles) y 240,0 -> 240
  t = t.replace(/(?<=\d)\.(?=\d{3}(?!\d))/g, '');
  t = t.replace(/(\d+),0+(?!\d)/g, '$1');
  // 06:05 -> 6 y 5; 14:00 -> 14 horas (los segundos no se leen)
  t = t.replace(/\b(\d{1,2}):(\d{2})(?::\d{2})?\b/g, (_, h, m) => (+m ? `${+h} y ${+m}` : `${+h} horas`));
  // 2 h 18 min -> 2 horas 18 minutos; 128 t -> 128 toneladas
  for (const [u, singular, plural] of UNIDADES) {
    t = t.replace(new RegExp(NUM + '\\s?' + u + FIN, 'gu'), (_, n) => `${n} ${n === '1' ? singular : plural}`);
  }
  t = t.replace(/(\d)\s?%/g, '$1 por ciento');
  // 07/12 -> 7 del 12
  t = t.replace(/\b(\d{1,2})\/(\d{1,2})\b/g, (_, d, m) => `${+d} del ${+m}`);
  // 26,2 -> 26 coma 2
  t = t.replace(/(\d),(\d)/g, '$1 coma $2');
  // N-2 -> N 2 (el guion se leería "menos")
  t = t.replace(/\b([A-Z]{1,2})-(\d+)\b/g, '$1 $2');
  return t.replace(/[ \t]+/g, ' ').trim();
}
