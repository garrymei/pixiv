import { View, Text } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useState } from 'react'
import './index.scss'

const ORNAMENTS = [
  ['💗', '怦然心动', '18%', '28%'], ['🦌', '卡皮巴拉', '38%', '40%'], ['🍲', '小火锅', '64%', '39%'],
  ['🛍️', '显眼包', '29%', '55%'], ['👑', '金元宝', '67%', '56%'], ['🎁', '烟花礼盒', '46%', '69%']
]

export default function ChristmasTree() {
  const [scene, setScene] = useState<'pink' | 'night'>('pink')
  const [showBlessing, setShowBlessing] = useState(false)
  const addBlessing = () => { setShowBlessing(false); Taro.showToast({ title: '祝福已挂上圣诞树', icon: 'success' }) }

  return <View className={`christmas-page christmas-page--${scene}`}>
    <View className="christmas-page__stars">✦　·　✧　·　✦　·　✧　·　✦</View>
    <View className="christmas-page__topbar"><View className="christmas-page__pill" onClick={() => Taro.navigateBack()}>‹　我的树</View><View className="christmas-page__top-actions">⌁　•••</View></View>
    <View className="christmas-page__header"><Text className="christmas-page__title">我的圣诞树</Text><Text className="christmas-page__subtitle">平安夜 20:00 拆开 · 还有 <Text className="christmas-page__days">15</Text> 天</Text></View>
    <View className="christmas-tree" onClick={() => Taro.showToast({ title: '每一份祝福都会发光', icon: 'none' })}>
      <Text className="christmas-tree__star">✦</Text><View className="christmas-tree__bell">🔔</View><View className="christmas-tree__top" /><View className="christmas-tree__middle" /><View className="christmas-tree__bottom" /><View className="christmas-tree__trunk" />
      {ORNAMENTS.map(([emoji, label, left, top]) => <View key={label} className="christmas-ornament" style={{ left, top }}><Text className="christmas-ornament__emoji">{emoji}</Text><Text className="christmas-ornament__label">{label}</Text></View>)}
    </View>
    <View className="christmas-page__scene-switch" onClick={() => setScene(scene === 'pink' ? 'night' : 'pink')}>‹　{scene === 'pink' ? '壁炉客厅' : '自家天台'} · 换场景　›</View>
    <View className="christmas-page__steps">❶ 种一棵树　›　❷ 朋友来挂祝福　›　❸ 平安夜一起拆开</View>
    <View className="christmas-page__hint">🔒 祝福会在平安夜 20:00 一起拆开</View><View className="christmas-page__cta" onClick={() => setShowBlessing(true)}>给我挂个祝福</View>
    {showBlessing && <View className="christmas-sheet__mask" onClick={() => setShowBlessing(false)}><View className="christmas-sheet" onClick={(event) => event.stopPropagation()}><View className="christmas-sheet__handle" /><View className="christmas-sheet__heading"><Text>给我挂个祝福</Text><Text onClick={() => setShowBlessing(false)}>×</Text></View><View className="christmas-sheet__chips"><Text className="is-active">全部</Text><Text>热门</Text><Text>玩梗</Text><Text>心动好运</Text></View><View className="christmas-sheet__gift">🎅　愿你冬日有暖阳，所念皆如愿</View><View className="christmas-sheet__input">写一句祝福给这棵树...</View><View className="christmas-sheet__submit" onClick={addBlessing}>挂上去</View></View></View>}
  </View>
}
