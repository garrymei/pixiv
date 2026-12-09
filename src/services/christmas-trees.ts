import { get } from './request'

export type ChristmasShareCode = { treeId: string; url: string }

export function getChristmasTreeShareCode(treeId: string) {
  return get<ChristmasShareCode>(`/christmas-trees/${encodeURIComponent(treeId)}/share-code`)
}
