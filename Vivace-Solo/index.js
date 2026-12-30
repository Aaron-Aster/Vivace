/**
 * Vivace Solo — host half.
 *
 * 全屏切换完全由浏览器端的 Fullscreen API 完成；宿主端只作为底座可用性的占位，
 * 底座缺位时安静等待，不直接接触任何 DSH 官方接口。
 */

export const name = 'vivace-solo'
export const inject = ['vivace']

export function apply(ctx) {
  const vivace = ctx.get('vivace')
  if (!vivace) return
}
