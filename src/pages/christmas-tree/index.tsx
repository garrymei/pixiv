import { View, Text, Textarea, Canvas, Image } from '@tarojs/components'
import Taro, { useLoad, useShareAppMessage, useShareTimeline } from '@tarojs/taro'
import { useMemo, useState } from 'react'
import './index.scss'
import { getChristmasTreeShareCode } from '../../services/christmas-trees'
import { CHRISTMAS_TREE_ENABLED } from '../../config/features'

type Blessing = { id: string; name: string; icon: string; text: string; createdAt: number }
type TreeData = { id: string; owner: string; scene: 'lounge' | 'rooftop'; blessings: Blessing[] }
const TREE_KEY = 'christmas_tree_data_v2'
const UNLOCK_AT = new Date(2026, 11, 25, 20, 0, 0).getTime()
const DEFAULT_BLESSINGS: Blessing[] = [
  { id: 'demo-1', name: '怦然心动', icon: '💗', text: '愿你冬日有暖阳，所念皆如愿', createdAt: Date.now() },
  { id: 'demo-2', name: '卡皮巴拉', icon: '🦌', text: '今年也要稳稳接住所有好运', createdAt: Date.now() }
]
function loadTree(): TreeData { return Taro.getStorageSync(TREE_KEY) || { id: 'D2T6RU', owner: '我的', scene: 'lounge', blessings: DEFAULT_BLESSINGS } }
function saveTree(tree: TreeData) { Taro.setStorageSync(TREE_KEY, tree) }

export default function ChristmasTree() {
  if (!CHRISTMAS_TREE_ENABLED) {
    return <View className="christmas-page christmas-page--disabled"><View className="christmas-page__disabled-card"><Text className="christmas-page__disabled-icon">🎄</Text><Text className="christmas-page__disabled-title">圣诞树活动暂未开放</Text><Text className="christmas-page__disabled-desc">活动准备中，开放后首页会出现入口。</Text><View className="christmas-page__disabled-back" onClick={() => Taro.navigateBack()}>返回首页</View></View></View>
  }
  const [tree, setTree] = useState<TreeData>(loadTree)
  const [showBlessing, setShowBlessing] = useState(false)
  const [showMyTree, setShowMyTree] = useState(false)
  const [showShareCard, setShowShareCard] = useState(false)
  const [showBlessingList, setShowBlessingList] = useState(false)
  const [shareCodeUrl, setShareCodeUrl] = useState('')
  const [shareCodeLoading, setShareCodeLoading] = useState(false)
  const [text, setText] = useState('')
  const [selectedIcon, setSelectedIcon] = useState('🎅')
  const [unlocked, setUnlocked] = useState(Date.now() >= UNLOCK_AT)
  const [scene, setScene] = useState(tree.scene)
  useLoad((params) => { if (params?.treeId && params.treeId !== tree.id) { setTree({ ...tree, id: params.treeId, owner: '朋友的', blessings: tree.blessings.slice(0, 4) }) } })
  useShareAppMessage(() => ({ title: `${tree.owner}的圣诞树，等你来挂祝福`, path: `/pages/christmas-tree/index?treeId=${tree.id}` }))
  useShareTimeline(() => ({ title: `${tree.owner}的圣诞树，等你来挂祝福`, query: `treeId=${tree.id}` }))
  const unlockText = useMemo(() => { const remain = Math.max(0, UNLOCK_AT - Date.now()); const days = Math.floor(remain / 86400000); const hours = Math.floor((remain % 86400000) / 3600000); return unlocked ? '平安夜已开启，祝福正在发光' : `平安夜 20:00 开启 · 还有 ${days} 天 ${hours} 小时` }, [unlocked])
  const persist = (next: TreeData) => { setTree(next); saveTree(next) }
  const submitBlessing = () => { const value = text.trim(); if (!value) return Taro.showToast({ title: '先写一句祝福吧', icon: 'none' }); persist({ ...tree, blessings: [...tree.blessings, { id: String(Date.now()), name: '匿名朋友', icon: selectedIcon, text: value, createdAt: Date.now() }] }); setText(''); setShowBlessing(false); Taro.showToast({ title: '祝福已挂上', icon: 'success' }) }
  const openBlessings = () => { if (!unlocked) return Taro.showModal({ title: '还没到拆礼物的时间', content: '所有祝福会在 2026 年 12 月 25 日 20:00 一起打开。', showCancel: false }); setUnlocked(true); setShowBlessingList(true) }
  const handleScene = () => { const next = scene === 'lounge' ? 'rooftop' : 'lounge'; setScene(next); persist({ ...tree, scene: next }) }
  const handleScan = () => Taro.scanCode({ onlyFromCamera: true }).then((result) => { const match = result.path?.match(/[?&]treeId=([^&]+)/) || result.result?.match(/treeId[=:]([A-Z0-9]+)/i); if (!match) return Taro.showToast({ title: '二维码不是圣诞树分享码', icon: 'none' }); Taro.redirectTo({ url: `/pages/christmas-tree/index?treeId=${match[1]}` }) }).catch(() => undefined)
  const openShareCard = async () => { setShowShareCard(true); if (shareCodeUrl || shareCodeLoading) return; setShareCodeLoading(true); try { const result = await getChristmasTreeShareCode(tree.id); setShareCodeUrl(result.url) } catch (error: any) { Taro.showToast({ title: error?.message || '小程序码生成失败', icon: 'none' }) } finally { setShareCodeLoading(false) } }
  const saveShareCode = async () => { if (!shareCodeUrl) return; try { const download = await Taro.downloadFile({ url: shareCodeUrl }); if (download.statusCode !== 200) throw new Error('download failed'); await Taro.saveImageToPhotosAlbum({ filePath: download.tempFilePath }); Taro.showToast({ title: '已保存到相册', icon: 'success' }) } catch { Taro.showModal({ title: '无法保存图片', content: '请在微信设置中允许保存到系统相册后重试。', showCancel: false }) } }

  return <View className={`christmas-page christmas-page--${scene}`}>
    <View className="christmas-page__glow" /><View className="christmas-page__snow">✦　·　✧　·　✦　·　✧　·　✦</View>
    <View className="christmas-page__nav"><View className="christmas-page__nav-pill" onClick={() => setShowMyTree(true)}>⌂　我的树</View><View className="christmas-page__nav-actions"><View onClick={handleScan}>⌁</View><View onClick={() => Taro.showShareMenu({ withShareTicket: true })}>•••</View></View></View>
    <View className="christmas-page__header"><Text className="christmas-page__eyebrow">MERRY & BRIGHT</Text><Text className="christmas-page__title">{tree.owner}的圣诞树</Text><View className="christmas-page__lock">{unlocked ? '✦' : '🔒'} {unlockText}</View></View>
    <View className="christmas-tree-stage" onClick={() => Taro.showToast({ title: '每一份祝福都会变成一盏灯', icon: 'none' })}><View className="tree-star">✦</View><View className="tree-bell">●</View><View className="tree-branch tree-branch--top" /><View className="tree-branch tree-branch--middle" /><View className="tree-branch tree-branch--bottom" /><View className="tree-trunk" />{tree.blessings.map((item, index) => <View key={item.id} className={`tree-ornament tree-ornament--${index % 6}`}><Text className="tree-ornament__icon">{item.icon}</Text><Text className="tree-ornament__label">{item.name}</Text></View>)}</View>
    <View className="christmas-page__scene" onClick={handleScene}>‹　{scene === 'lounge' ? '壁炉客厅' : '自家天台'} · 换场景　›</View><View className="christmas-page__progress">❶ 种一棵树　›　❷ 朋友来挂祝福　›　❸ 平安夜一起拆开</View><View className="christmas-page__board"><Text>{tree.owner}的树</Text><Text>已收到 <Text className="christmas-page__count">{tree.blessings.length}</Text> 份祝福</Text></View><View className="christmas-page__hint">🔒 {unlocked ? '祝福已经打开，快看看谁来过' : '祝福会在平安夜 20:00 一起拆开'}</View>
    <View className="christmas-page__actions"><View className="christmas-page__secondary" onClick={openBlessings}>{unlocked ? '打开祝福' : '平安夜开启'}</View><View className="christmas-page__primary" onClick={() => setShowBlessing(true)}>给TA挂祝福</View></View>
    {showBlessing && <View className="sheet-mask" onClick={() => setShowBlessing(false)}><View className="blessing-sheet" onClick={(event) => event.stopPropagation()}><View className="sheet-handle" /><View className="sheet-heading"><Text>给{tree.owner}挂个祝福</Text><Text onClick={() => setShowBlessing(false)}>×</Text></View><Text className="sheet-desc">选一枚小挂件，再写下想说的话</Text><View className="icon-picker">{['🎅', '💗', '🦌', '🎁', '⭐'].map((icon) => <View key={icon} className={selectedIcon === icon ? 'icon-choice is-active' : 'icon-choice'} onClick={() => setSelectedIcon(icon)}>{icon}</View>)}</View><Textarea className="blessing-input" maxlength={100} value={text} onInput={(event) => setText(event.detail.value)} placeholder="想对TA说点什么？" /><Text className="input-count">{text.length}/100</Text><View className="sheet-submit" onClick={submitBlessing}>挂上去</View></View></View>}
    {showMyTree && <View className="sheet-mask" onClick={() => setShowMyTree(false)}><View className="my-tree-sheet" onClick={(event) => event.stopPropagation()}><View className="sheet-heading"><Text>我的树</Text><Text onClick={() => setShowMyTree(false)}>×</Text></View><View className="my-tree-code">树号　<Text>{tree.id}</Text><Text onClick={() => Taro.setClipboardData({ data: tree.id })}>复制</Text></View><Text className="sheet-desc">生成图片后分享给朋友，扫码即可进入这棵树</Text><View className="sheet-submit" onClick={openShareCard}>生成分享图片</View><View className="scan-link" onClick={handleScan}>扫一扫，进入朋友的树　›</View></View></View>}
    {showShareCard && <View className="sheet-mask" onClick={() => setShowShareCard(false)}><View className="share-card-sheet" onClick={(event) => event.stopPropagation()}><View className="share-card"><Text className="share-card__small">MERRY & BRIGHT</Text><Text className="share-card__title">来给我的圣诞树</Text><Text className="share-card__title share-card__title--accent">挂个祝福吧</Text><View className="share-card__tree">🎄</View>{shareCodeUrl ? <Image className="share-card__qrcode" src={shareCodeUrl} mode="aspectFit" onLongPress={saveShareCode} /> : <View className="share-card__qrcode-placeholder">{shareCodeLoading ? '正在生成小程序码…' : '小程序码生成失败'}</View>}<View className="share-card__code"><Text>树号 {tree.id}</Text><Text>扫码进入这棵圣诞树</Text></View></View><View className="sheet-submit" onClick={() => setShowShareCard(false)}>长按二维码保存图片</View><View className="sheet-submit sheet-submit--share" onClick={() => Taro.showShareMenu({ withShareTicket: true })}>分享给朋友</View><Text className="share-card__note">长按二维码即可保存；首次保存请允许微信访问相册</Text></View></View>}
    {showBlessingList && <View className="sheet-mask" onClick={() => setShowBlessingList(false)}><View className="my-tree-sheet" onClick={(event) => event.stopPropagation()}><View className="sheet-heading"><Text>收到的祝福</Text><Text onClick={() => setShowBlessingList(false)}>×</Text></View>{tree.blessings.map((item) => <View className="blessing-row" key={item.id}><Text className="blessing-row__icon">{item.icon}</Text><View><Text className="blessing-row__name">{item.name}</Text><Text className="blessing-row__text">{item.text}</Text></View></View>)}</View></View>}
    <Canvas canvasId="share-card-canvas" className="share-card-canvas" />
  </View>
}
