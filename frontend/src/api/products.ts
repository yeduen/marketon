import { httpClient } from './http'

// Types
export interface ProductImageInfo {
  id: number
  image_url: string | null
  alt_text: string
  order: number
  is_main: boolean
}

/** 상품마다 함께 보여주는 판매자 정보 */
export interface ProductSeller {
  id: number
  name: string
  region: string
}

/** 상세페이지의 한 칸. 사진이면 image_url이 있고, 글이면 null */
export interface DetailBlockInfo {
  id: number
  text: string
  image_url: string | null
}

export interface Product {
  id: number
  name: string
  description: string
  price: number
  category: string
  stock: number
  image_url?: string
  images?: ProductImageInfo[]
  is_active: boolean
  /** 등록한 사람의 아이디. 로그인하지 않으면 null */
  created_by: string | null
  seller: ProductSeller
  /** 상품 하나를 불러올 때만 있음 */
  detail?: DetailBlockInfo[]
  /** 지금 로그인한 사람이 수정·삭제할 수 있는지 */
  can_edit: boolean
  /** 판매자가 정한 배송비와 무료배송 기준 */
  shipping_fee: number
  free_shipping_over: number | null
  /** 후기의 평균 별점. 후기가 없으면 null */
  rating: number | null
  review_count: number
  created_at: string
  updated_at: string
}

export interface ProductCreateRequest {
  name: string
  description: string
  price: number
  category: string
  stock: number
  image_url?: string
}

export interface ProductUpdateRequest extends Partial<ProductCreateRequest> {}

export interface ProductListResponse {
  count: number
  next: string | null
  previous: string | null
  results: Product[]
}

export interface ProductListParams {
  page?: number
  page_size?: number
  search?: string
  category?: string
  ordering?: string
  is_active?: boolean
  /** 내가 등록한 상품만 */
  mine?: boolean
  /** 이 판매자의 상품만 */
  seller?: number
}

// API Functions
export const productsApi = {
  /**
   * 상품 목록 조회
   */
  list: async (params?: ProductListParams): Promise<ProductListResponse> => {
    try {
      const searchParams = new URLSearchParams()
      
      if (params?.page) searchParams.append('page', params.page.toString())
      if (params?.page_size) searchParams.append('page_size', params.page_size.toString())
      if (params?.search) searchParams.append('search', params.search)
      if (params?.category) searchParams.append('category', params.category)
      if (params?.ordering) searchParams.append('ordering', params.ordering)
      if (params?.is_active !== undefined) searchParams.append('is_active', String(params.is_active))

      if (params?.mine) searchParams.append('mine', 'true')
      if (params?.seller) searchParams.append('seller', String(params.seller))

      const queryString = searchParams.toString()
      const url = `/products/${queryString ? `?${queryString}` : ''}`
      
      const response = await httpClient.get<ProductListResponse>(url, { publicRequest: true })
      return response.data
    } catch (error) {
      console.error('Products list API error:', error)
      throw error
    }
  },

  /**
   * 상품 상세 조회
   */
  detail: async (id: number): Promise<Product> => {
    try {
      const response = await httpClient.get<Product>(`/products/${id}/`, { publicRequest: true })
      return response.data
    } catch (error) {
      console.error('Product detail API error:', error)
      throw error
    }
  },

  /**
   * 상품 생성
   */
  create: async (data: ProductCreateRequest): Promise<Product> => {
    try {
      const response = await httpClient.post<Product>('/products/', data)
      return response.data
    } catch (error) {
      console.error('Product create API error:', error)
      throw error
    }
  },

  /**
   * 이미지를 포함한 상품 생성
   */
  createWithImages: async (data: FormData): Promise<Product> => {
    try {
      const response = await httpClient.post<Product>('/products/', data, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 180000, // 상세페이지 사진까지 올리면 기본 10초보다 오래 걸릴 수 있음
      })
      return response.data
    } catch (error) {
      console.error('Product create with images API error:', error)
      throw error
    }
  },

  /**
   * 이미지를 포함한 상품 수정 (이미지를 보내면 기존 이미지를 모두 바꿈)
   */
  updateWithImages: async (id: number, data: FormData): Promise<Product> => {
    const response = await httpClient.patch<Product>(`/products/${id}/`, data, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 180000,
    })
    return response.data
  },

  /**
   * 상품 수정
   */
  update: async (id: number, data: ProductUpdateRequest): Promise<Product> => {
    try {
      const response = await httpClient.patch<Product>(`/products/${id}/`, data)
      return response.data
    } catch (error) {
      console.error('Product update API error:', error)
      throw error
    }
  },

  /**
   * 상품 삭제
   */
  delete: async (id: number): Promise<void> => {
    try {
      await httpClient.delete(`/products/${id}/`)
    } catch (error) {
      console.error('Product delete API error:', error)
      throw error
    }
  },

  /**
   * 상품 검색
   */
  search: async (query: string, params?: Omit<ProductListParams, 'search'>): Promise<ProductListResponse> => {
    return productsApi.list({ ...params, search: query })
  },

  /**
   * 카테고리별 상품 목록
   */
  byCategory: async (category: string, params?: Omit<ProductListParams, 'category'>): Promise<ProductListResponse> => {
    return productsApi.list({ ...params, category })
  }
}

export default productsApi
