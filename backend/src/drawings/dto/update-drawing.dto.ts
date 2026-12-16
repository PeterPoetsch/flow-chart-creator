import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDefined,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import {
  ACCENTS,
  EDGE_STYLES,
  NODE_TYPES,
  type Accent,
  type EdgeStyle,
  type NodeType,
} from '../interfaces/drawing.interface.js';

export const MAX_NODES = 2000;
export const MAX_EDGES = 4000;
const COORD_LIMIT = 1_000_000;

export class PositionDto {
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(-COORD_LIMIT)
  @Max(COORD_LIMIT)
  x: number;

  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(-COORD_LIMIT)
  @Max(COORD_LIMIT)
  y: number;
}

export class ViewportDto extends PositionDto {
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0.01)
  @Max(10)
  zoom: number;
}

export class NodeDataDto {
  @IsString()
  @MaxLength(500)
  label: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @IsOptional()
  @IsIn(ACCENTS)
  accent?: Accent;
}

export class NodeDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  id: string;

  @IsIn(NODE_TYPES)
  type: NodeType;

  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => PositionDto)
  position: PositionDto;

  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => NodeDataDto)
  data: NodeDataDto;
}

export class EdgeDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  id: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  source: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  target: string;

  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @MaxLength(50)
  sourceHandle?: string | null;

  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @MaxLength(50)
  targetHandle?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  label?: string;

  @IsOptional()
  @IsIn(EDGE_STYLES)
  style?: EdgeStyle;
}

/** Body of `PUT /api/drawings/:id`: the full editable state of a drawing. */
export class UpdateDrawingDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => ViewportDto)
  viewport: ViewportDto;

  @IsArray()
  @ArrayMaxSize(MAX_NODES)
  @ValidateNested({ each: true })
  @Type(() => NodeDto)
  nodes: NodeDto[];

  @IsArray()
  @ArrayMaxSize(MAX_EDGES)
  @ValidateNested({ each: true })
  @Type(() => EdgeDto)
  edges: EdgeDto[];
}

/** Body of `PATCH /api/drawings/:id`: metadata only (used by the library's Rename action). */
export class PatchDrawingDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;
}
