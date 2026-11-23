import { computed, onBeforeUnmount, ref, watch } from "vue";

/**
 * Раскладка «кирпичной кладкой» для CSS Grid.
 *
 * Плитки галереи имеют разные пропорции, поэтому обычная сетка оставляет
 * пустоты: высота ряда равна самой высокой плите в ряду, а низкие плитки
 * не дотягиваются до соседей. Здесь каждый элемент занимает столько строк
 * сетки (`grid-auto-rows`), сколько нужно под его соотношение сторон,
 * поэтому пустот не остаётся.
 *
 * Использование:
 *   const { containerRef, tileStyle } = useMasonryGrid(() => items.value.map(i => i.aspect_ratio));
 *   <div ref="containerRef" class="grid"> <div :style="tileStyle(index)" />
 */
export function useMasonryGrid(
  ratios: () => Array<number | null | undefined>,
  options: { rowHeight?: number; gap?: number } = {}
) {
  const rowHeight = options.rowHeight ?? 8;
  const gap = options.gap ?? 12;

  const containerRef = ref<HTMLElement | null>(null);
  const columnWidth = ref(0);

  let observer: ResizeObserver | null = null;

  /** Ширина колонки берётся из вычисленных стилей: auto-fill уже посчитан. */
  function measure() {
    const element = containerRef.value;
    if (!element) return;
    const columns = getComputedStyle(element).gridTemplateColumns;
    const first = Number.parseFloat(columns.split(" ")[0] ?? "");
    if (Number.isFinite(first) && first > 0 && first !== columnWidth.value) {
      columnWidth.value = first;
    }
  }

  /**
   * Сетка появляется позже (после загрузки данных), поэтому следим за самим
   * ref, а не только за моментом монтирования страницы.
   */
  watch(
    containerRef,
    (element) => {
      observer?.disconnect();
      observer = null;
      if (!element) return;
      measure();
      if (typeof ResizeObserver !== "undefined") {
        observer = new ResizeObserver(measure);
        observer.observe(element);
      }
    },
    { immediate: true, flush: "post" }
  );

  onBeforeUnmount(() => {
    observer?.disconnect();
    observer = null;
  });

  const spans = computed(() => {
    const width = columnWidth.value;
    return ratios().map((ratio) => {
      // Очень вытянутые кадры ограничиваем, иначе плитка занимает весь экран.
      const safe = Math.min(Math.max(ratio || 1, 0.5), 2.4);
      if (!width) return 1;
      const height = width / safe;
      return Math.max(1, Math.ceil((height + gap) / (rowHeight + gap)));
    });
  });

  function tileStyle(index: number): Record<string, string> {
    return { gridRowEnd: `span ${spans.value[index] ?? 1}` };
  }

  return { containerRef, spans, tileStyle, rowHeight, gap };
}
