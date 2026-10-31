import type { FieldSchema, Recordable } from '@hotshoe/shared'
import { formatMetric, type MetricInput } from './metrics'
import { topNWithOthers, type RankItem, type TrendOptionConfig } from './options'

/** A chart's data as a table: the accessible twin every chart should offer. */
export interface ChartTable {
  schema: FieldSchema[]
  rows: Recordable[]
}

const column = (prop: string, label: string, metric?: MetricInput, locale?: string) => {
  const format = (value: unknown) => formatMetric(metric, value, { locale, compact: false })
  return { prop, label, table: { format, align: 'right' as const }, list: { format } }
}

/** One row per category with a column per series, values written out in full. */
export function trendTable(config: TrendOptionConfig, dimensionLabel: string): ChartTable {
  const { metrics = {}, locale } = config
  return {
    schema: [
      { prop: config.dimension, label: dimensionLabel },
      ...config.series.map((item) =>
        column(
          item.key,
          item.label ?? metrics[item.key]?.label ?? item.key,
          metrics[item.key],
          locale
        )
      )
    ],
    rows: config.data.map((row) => ({ ...row }))
  }
}

/** The ranked items in order, including the folded "Others" entry when there is one. */
export function rankTable(
  items: readonly RankItem[],
  options: {
    nameLabel: string
    metric?: MetricInput
    topN?: number
    othersLabel?: string
    locale?: string
  }
): ChartTable {
  const ranked = topNWithOthers(items, options.topN ?? items.length, options.othersLabel)
  return {
    schema: [
      { prop: 'name', label: options.nameLabel },
      column('value', options.metric?.label ?? '', options.metric, options.locale)
    ],
    rows: ranked.map(({ name, value }) => ({ name, value }))
  }
}
