interface MinStockRecommendationCellProps {
  current: number
  recommended: number
}

export function MinStockRecommendationCell({ current, recommended }: MinStockRecommendationCellProps) {
  const needsAttention = recommended > current

  return (
    <div
      className={`inline-flex items-center gap-1.5 px-2 py-1 rounded text-xs font-medium ${
        needsAttention
          ? "bg-amber-50 border border-amber-200 text-amber-800"
          : "text-muted-foreground"
      }`}
    >
      <span>{current}</span>
      {needsAttention && (
        <>
          <span className="text-amber-400">→</span>
          <span className="font-bold text-amber-700">{recommended}</span>
        </>
      )}
    </div>
  )
}
