import { BadRequestException, ConflictException, Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { In, Repository } from 'typeorm'
import { CreatePostDto } from './dto/create-post.dto'
import { autoModerate } from '../../common/utils/moderation'
import { ModerationStatus } from '../../types/enums'
import { Post } from '../../database/entities/post.entity'
import { PostImage } from '../../database/entities/post-image.entity'
import { User } from '../../database/entities/user.entity'
import { UploadsService } from '../uploads/uploads.service'
import { AppSettingsService } from '../app-settings/app-settings.service'
import { PostContentBlock } from '../../database/entities/post.entity'

type PostResponse = {
  id: number
  author_id: number
  title: string
  content: string
  content_blocks: PostContentBlock[]
  source_name: string
  source_url: string
  post_type: 'work' | 'daily'
  cover_image: string
  cover_thumbnail: string
  images: string[]
  image_thumbnails: string[]
  tags: string[]
  location: string
  created_at: number
  like_count: number
  comment_count: number
  moderation_status: ModerationStatus
  moderation_reason: string
  user: {
    id: number
    nickname: string
    avatar: string
  }
}

const POST_SUBMISSION_TTL = 5000
const recentPostSubmissions = new Map<string, number>()

const CONTENT_BLOCK_TYPES = new Set(['heading', 'paragraph', 'image', 'callout'])

function normalizeContentBlocks(value: unknown): PostContentBlock[] {
  if (value == null) return []
  if (!Array.isArray(value)) throw new BadRequestException('content_blocks must be an array')
  return value.map((raw, index) => {
    if (!raw || typeof raw !== 'object') throw new BadRequestException(`invalid content block at ${index}`)
    const item = raw as Record<string, unknown>
    const type = String(item.type || '') as PostContentBlock['type']
    if (!CONTENT_BLOCK_TYPES.has(type)) throw new BadRequestException(`invalid content block type at ${index}`)
    const text = typeof item.text === 'string' ? item.text.trim() : ''
    const url = typeof item.url === 'string' ? item.url.trim() : ''
    const caption = typeof item.caption === 'string' ? item.caption.trim() : ''
    if (['heading', 'paragraph', 'callout'].includes(type) && !text) {
      throw new BadRequestException(`content block text is required at ${index}`)
    }
    if (type === 'image' && !url) throw new BadRequestException(`content block image url is required at ${index}`)
    if (text.length > 3000 || url.length > 1024 || caption.length > 255) {
      throw new BadRequestException(`content block is too long at ${index}`)
    }
    return { type, ...(text ? { text } : {}), ...(url ? { url } : {}), ...(caption ? { caption } : {}) }
  })
}

function buildPostSubmissionKey(authorId: number, dto: CreatePostDto) {
  return JSON.stringify({
    authorId,
    title: dto.title.trim(),
    content: (dto.content || '').trim(),
    content_blocks: dto.content_blocks || [],
    source_name: (dto.source_name || '').trim(),
    source_url: (dto.source_url || '').trim(),
    post_type: dto.post_type,
    cover_image: dto.cover_image || '',
    images: (dto.images || []).filter(Boolean),
    location: (dto.location || '').trim(),
    tags: (dto.tags || []).filter(Boolean)
  })
}

@Injectable()
export class PostsService {
  constructor(
    @InjectRepository(Post)
    private readonly postsRepo: Repository<Post>,
    @InjectRepository(PostImage)
    private readonly postImagesRepo: Repository<PostImage>,
    @InjectRepository(User)
    private readonly usersRepo: Repository<User>,
    private readonly uploadsService: UploadsService,
    private readonly appSettingsService: AppSettingsService
  ) {}

  private normalizeTags(post: Post) {
    if (Array.isArray(post.tagsJson)) return post.tagsJson.filter(Boolean)
    if (Array.isArray(post.tags)) return post.tags.filter(Boolean)
    if (typeof post.tags === 'string') {
      try {
        const parsed = JSON.parse(post.tags)
        return Array.isArray(parsed) ? parsed.filter(Boolean) : []
      } catch {
        return []
      }
    }
    return []
  }

  private async buildResponse(items: Post[]): Promise<PostResponse[]> {
    if (items.length === 0) return []
    const postIds = items.map((item) => item.id)
    const authorIds = Array.from(new Set(items.map((item) => item.authorId)))
    const [images, users] = await Promise.all([
      this.postImagesRepo.find({ where: { postId: In(postIds) }, order: { sortOrder: 'ASC', id: 'ASC' } }),
      this.usersRepo.find({ where: { id: In(authorIds) } })
    ])
    const imageMap = new Map<number, string[]>()
    for (const image of images) {
      const list = imageMap.get(image.postId) || []
      list.push(image.imageUrl)
      imageMap.set(image.postId, list)
    }
    const userMap = new Map(users.map((user) => [user.id, user]))

    return Promise.all(items.map(async (item) => {
      const user = userMap.get(item.authorId)
      const itemImages = imageMap.get(item.id) || []
      const coverImage = item.coverImage || itemImages[0] || ''
      const coverThumbnail = await this.uploadsService.getThumbnailUrl(coverImage)
      const imageThumbnails = itemImages.map((url, index) => index === 0 ? (coverThumbnail || url) : url)
      const tags = this.normalizeTags(item)
      return {
        id: item.id,
        author_id: item.authorId,
        title: item.title || '',
        content: item.content || '',
        content_blocks: Array.isArray(item.contentBlocks) ? item.contentBlocks : [],
        source_name: item.sourceName || '',
        source_url: item.sourceUrl || '',
        post_type: item.postType as 'work' | 'daily',
        cover_image: coverImage,
        cover_thumbnail: coverThumbnail,
        images: itemImages,
        image_thumbnails: imageThumbnails,
        tags,
        location: item.location || '',
        created_at: item.createdAt?.getTime?.() || Date.now(),
        like_count: item.likeCount || 0,
        comment_count: item.commentCount || 0,
        moderation_status: item.moderationStatus,
        moderation_reason: item.moderationReason || '',
        user: {
          id: item.authorId,
          nickname: user?.nickname || `用户${item.authorId}`,
          avatar: user?.avatarUrl || ''
        }
      }
    }))
  }

  async list(params: { type?: 'work' | 'daily'; page?: number; pageSize?: number }) {
    const { type, page = 1, pageSize = 10 } = params || {}
    const where = {
      moderationStatus: ModerationStatus.APPROVED,
      ...(type ? { postType: type } : {})
    }
    const [items, total] = await this.postsRepo.findAndCount({
      where,
      order: { createdAt: 'DESC', id: 'DESC' },
      skip: (page - 1) * pageSize,
      take: pageSize
    })
    const data = await this.buildResponse(items)
    return { list: data, total, page, pageSize }
  }

  async listForAdmin(params: { status?: ModerationStatus; page?: number; pageSize?: number }) {
    const { status, page = 1, pageSize = 20 } = params || {}
    const [items, total] = await this.postsRepo.findAndCount({
      where: status ? { moderationStatus: status } : {},
      order: { createdAt: 'DESC', id: 'DESC' },
      skip: (page - 1) * pageSize,
      take: pageSize
    })
    const data = await this.buildResponse(items)
    return { list: data, total, page, pageSize }
  }

  async getById(id: number) {
    const item = await this.postsRepo.findOne({ where: { id } })
    if (!item || item.moderationStatus !== ModerationStatus.APPROVED) return null
    const [data] = await this.buildResponse([item])
    return data || null
  }

  async create(authorId: number, dto: CreatePostDto) {
    await this.appSettingsService.assertPublishEnabled()
    const now = Date.now()
    const submissionKey = buildPostSubmissionKey(authorId, dto)
    const recentSubmitAt = recentPostSubmissions.get(submissionKey)
    if (recentSubmitAt && now - recentSubmitAt < POST_SUBMISSION_TTL) {
      throw new ConflictException('duplicate submit')
    }
    const images = (dto.images || []).filter(Boolean)
    const tags = (dto.tags || []).filter(Boolean)
    const contentBlocks = normalizeContentBlocks(dto.content_blocks)
    const blockText = contentBlocks.map((block) => block.text || block.caption || '').join('\n')
    const review = autoModerate({
      text: `${dto.title}\n${dto.content || ''}\n${blockText}\n${(dto.tags || []).join(' ')}\n${dto.location || ''}`,
      images: Array.from(new Set([
        ...images,
        ...contentBlocks.filter((block) => block.type === 'image').map((block) => block.url || '').filter(Boolean)
      ]))
    })
    const entity = await this.postsRepo.save(this.postsRepo.create({
      authorId,
      title: dto.title.trim(),
      content: dto.content?.trim() || '',
      contentBlocks,
      sourceName: dto.source_name?.trim() || '',
      sourceUrl: dto.source_url?.trim() || '',
      postType: dto.post_type,
      coverImage: dto.cover_image || images[0] || '',
      tags,
      tagsJson: tags,
      location: dto.location?.trim() || '',
      likeCount: 0,
      commentCount: 0,
      moderationStatus: review.status,
      moderationReason: review.reason || ''
    }))

    if (images.length > 0) {
      await this.postImagesRepo.save(images.map((imageUrl, index) => this.postImagesRepo.create({
        postId: entity.id,
        imageUrl,
        sortOrder: index
      })))
    }
    recentPostSubmissions.set(submissionKey, now)
    const [data] = await this.buildResponse([entity])
    return data
  }

  async listMine(authorId: number, page = 1, pageSize = 10) {
    const [items, total] = await this.postsRepo.findAndCount({
      where: { authorId },
      order: { createdAt: 'DESC', id: 'DESC' },
      skip: (page - 1) * pageSize,
      take: pageSize
    })
    const data = await this.buildResponse(items)
    return { list: data, total, page, pageSize }
  }

  async review(id: number, action: 'approve' | 'reject', reason?: string) {
    const item = await this.postsRepo.findOne({ where: { id } })
    if (!item) return null
    item.moderationStatus = action === 'approve' ? ModerationStatus.APPROVED : ModerationStatus.REJECTED
    item.moderationReason = action === 'approve' ? '' : (reason || '内容审核未通过')
    const saved = await this.postsRepo.save(item)
    const [data] = await this.buildResponse([saved])
    return data || null
  }
}
