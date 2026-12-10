import { BadRequestException, Injectable, ServiceUnavailableException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { createHash } from 'crypto'
import { mkdir, readFile, writeFile } from 'fs/promises'
import { join } from 'path'
import { getUploadDir } from '../../common/utils/upload-dir'

@Injectable()
export class ChristmasTreesService {
  private token?: { value: string; expiresAt: number }
  constructor(private readonly config: ConfigService) {}

  private async getAccessToken() {
    const appid = this.config.get<string>('WX_APP_ID')
    const secret = this.config.get<string>('WX_APP_SECRET')
    if (!appid || !secret || appid.startsWith('your-') || secret.startsWith('your-')) throw new ServiceUnavailableException('微信小程序配置未完成')
    if (this.token && this.token.expiresAt > Date.now() + 60_000) return this.token.value
    const url = new URL('https://api.weixin.qq.com/cgi-bin/token')
    url.searchParams.set('grant_type', 'client_credential')
    url.searchParams.set('appid', appid)
    url.searchParams.set('secret', secret)
    const response = await fetch(url)
    const data = await response.json() as { access_token?: string; expires_in?: number; errmsg?: string }
    if (!response.ok || !data.access_token) throw new ServiceUnavailableException(data.errmsg || '微信 access_token 获取失败')
    this.token = { value: data.access_token, expiresAt: Date.now() + (data.expires_in || 7200) * 1000 }
    return data.access_token
  }

  async getShareCode(treeId: string) {
    const normalized = String(treeId || '').trim().toUpperCase()
    if (!/^[A-Z0-9]{4,32}$/.test(normalized)) throw new BadRequestException('树号格式不正确')
    const dir = getUploadDir()
    await mkdir(dir, { recursive: true })
    const envVersion = this.config.get<string>('WX_ENV_VERSION') || 'trial'
    const filename = `christmas-tree-${envVersion}-${createHash('sha1').update(normalized).digest('hex').slice(0, 20)}.jpg`
    const filePath = join(dir, filename)
    try { await readFile(filePath) } catch {
      const token = await this.getAccessToken()
      const response = await fetch(`https://api.weixin.qq.com/wxa/getwxacodeunlimit?access_token=${encodeURIComponent(token)}`, {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ scene: `treeId=${normalized}`, page: 'pages/christmas-tree/index', width: 430, check_path: true, env_version: envVersion })
      })
      const buffer = Buffer.from(await response.arrayBuffer())
      const contentType = response.headers.get('content-type') || ''
      if (!response.ok || !contentType.includes('image')) throw new ServiceUnavailableException(buffer.toString('utf8') || '微信小程序码生成失败')
      await writeFile(filePath, buffer)
    }
    const base = (this.config.get<string>('UPLOAD_BASE_URL') || '').replace(/\/$/, '')
    return { treeId: normalized, url: `${base}/uploads/${filename}` }
  }
}
