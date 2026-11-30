import { ArrayMaxSize, IsArray, IsIn, IsOptional, IsString, Length } from 'class-validator'

export type CreatePostContentBlock = {
  type: 'heading' | 'paragraph' | 'image' | 'callout'
  text?: string
  url?: string
  caption?: string
}

export class CreatePostDto {
  @IsString()
  @Length(1, 255)
  title!: string

  @IsOptional()
  @IsString()
  @Length(0, 2000)
  content?: string

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(40)
  content_blocks?: CreatePostContentBlock[]

  @IsOptional()
  @IsString()
  @Length(0, 128)
  source_name?: string

  @IsOptional()
  @IsString()
  @Length(0, 1024)
  source_url?: string

  @IsIn(['work', 'daily'])
  post_type!: 'work' | 'daily'

  @IsOptional()
  @IsString()
  cover_image?: string

  @IsArray()
  @ArrayMaxSize(9)
  @IsString({ each: true })
  images?: string[]

  @IsOptional()
  @IsString()
  location?: string

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[]
}
