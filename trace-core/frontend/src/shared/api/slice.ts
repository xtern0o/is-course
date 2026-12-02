export interface SliceResponse<T> {
  content: T[]
  number: number
  size: number
  numberOfElements: number
  first: boolean
  last: boolean
  empty: boolean
}
