/**
 * Declarative editable-field specs per node type. The properties panel renders
 * itself from these — add a field here, it appears in the inspector, no panel
 * code changes. Faithful port of the reference $lib/canvas/properties.ts (pure TS).
 *
 * `key` is a path into the node: a bare key (`columns`) or a dotted style path
 * (`style.align`). The editor's get/set helpers resolve both.
 */
import type { NodeType } from './document'

export type FieldKind =
  | 'text'
  | 'textarea'
  | 'number'
  | 'boolean'
  | 'color'
  | 'select'
  | 'category'
  | 'menuItem'
  | 'role'

/**
 * `local` (default) edits mutate only this design's CanvasDoc. `shared` edits
 * write the underlying menu item, so they change every screen and the public
 * menu — the inspector flags them and confirms before writing.
 */
export type FieldScope = 'local' | 'shared'

export interface FieldSpec {
  key: string
  label: string
  kind: FieldKind
  options?: readonly string[]
  min?: number
  max?: number
  scope?: FieldScope
}

export const NODE_FIELDS: Record<NodeType, FieldSpec[]> = {
  text: [
    { key: 'role', label: 'Style role', kind: 'role' },
    { key: 'text', label: 'Text', kind: 'textarea' },
    { key: 'textLocal', label: 'Text (Czech)', kind: 'textarea' },
    {
      key: 'style.align',
      label: 'Align',
      kind: 'select',
      options: ['left', 'center', 'right', 'justify'],
    },
    { key: 'color', label: 'Colour', kind: 'color' },
  ],
  banner: [
    { key: 'text', label: 'Text (EN)', kind: 'text' },
    { key: 'textLocal', label: 'Text (CZ)', kind: 'text' },
    { key: 'variant', label: 'Variant', kind: 'select', options: ['accent', 'plain'] },
  ],
  foodGrid: [
    { key: 'categoryName', label: 'Category', kind: 'category' },
    { key: 'columns', label: 'Columns (0 = list)', kind: 'number', min: 0, max: 4 },
    { key: 'photoSize', label: 'Photo size', kind: 'select', options: ['s', 'm', 'l'] },
    { key: 'showPhotos', label: 'Show photos', kind: 'boolean' },
    { key: 'photosOnly', label: 'Photos only (no text)', kind: 'boolean' },
    { key: 'leader', label: 'Dotted leaders', kind: 'boolean' },
    { key: 'showPrices', label: 'Show prices', kind: 'boolean' },
    { key: 'showChinese', label: 'Show Chinese', kind: 'boolean' },
    { key: 'gap', label: 'Gap (px)', kind: 'number', min: 0, max: 80 },
    { key: 'maxItems', label: 'Max items (0 = all)', kind: 'number', min: 0, max: 50 },
  ],
  foodItem: [
    { key: 'menuItemId', label: 'Dish', kind: 'menuItem' },
    { key: 'showPhoto', label: 'Show photo', kind: 'boolean' },
    { key: 'showPrice', label: 'Show price', kind: 'boolean' },
    { key: 'showChinese', label: 'Show Chinese', kind: 'boolean' },
  ],
  image: [
    { key: 'url', label: 'Image URL', kind: 'text' },
    { key: 'fit', label: 'Fit', kind: 'select', options: ['cover', 'contain'] },
    { key: 'radius', label: 'Corner radius', kind: 'number', min: 0, max: 200 },
  ],
  shape: [
    { key: 'shape', label: 'Shape', kind: 'select', options: ['rect', 'ellipse', 'line'] },
    { key: 'fill', label: 'Fill', kind: 'color' },
    { key: 'stroke', label: 'Stroke', kind: 'color' },
    { key: 'strokeWidth', label: 'Stroke width', kind: 'number', min: 0, max: 40 },
    { key: 'radius', label: 'Corner radius', kind: 'number', min: 0, max: 200 },
  ],
  section: [],
}

export function fieldsFor(type: NodeType): FieldSpec[] {
  return NODE_FIELDS[type] ?? []
}

/**
 * Editable fields of the SHARED menu item a `foodItem` node binds to. `key` is the
 * menu-item field, not a node path. Editing these changes the dish everywhere.
 */
export const SHARED_ITEM_FIELDS: FieldSpec[] = [
  { key: 'name', label: 'Title', kind: 'text', scope: 'shared' },
  { key: 'nameLocal', label: 'Title (Czech)', kind: 'text', scope: 'shared' },
  { key: 'nameChinese', label: 'Title (Chinese)', kind: 'text', scope: 'shared' },
]

/** Shared fields apply only to nodes that bind a single live menu item. */
export function sharedFieldsFor(type: NodeType): FieldSpec[] {
  return type === 'foodItem' ? SHARED_ITEM_FIELDS : []
}
