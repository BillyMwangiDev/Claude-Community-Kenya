/** Builds a page the way Next.js does: the flight stream is split over several script tags. */
export function page(stream: string, size = 40): string {
  const chunks: string[] = [];
  for (let i = 0; i < stream.length; i += size) chunks.push(stream.slice(i, i + size));
  const scripts = chunks.map((c) => "<script>self.__next_f.push(" + JSON.stringify([1, c]) + ")<\/script>").join("");
  return "<html><body>" + '<script>self.__next_f.push([0])<\/script>' + scripts + "</body></html>";
}

