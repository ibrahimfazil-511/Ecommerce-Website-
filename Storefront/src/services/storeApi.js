import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react'
import { supabase } from '../lib/supabase'

const apiBaseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/+$/, '')

export const storeApi = createApi({
  reducerPath: 'storeApi',
  baseQuery: fetchBaseQuery({
    baseUrl: `${apiBaseUrl}/store/`,
    prepareHeaders: async (headers) => {
      if (supabase) {
        const { data, error } = await supabase.auth.getSession()
          if (error) {
            console.error('Could not read the current customer session for the Storefront API.')
            return headers
          }
        if (data.session?.access_token) {
          headers.set('authorization', `Bearer ${data.session.access_token}`)
        }
      }
      return headers
    },
  }),
  tagTypes: ['Product', 'Order'],
  endpoints: (builder) => ({
    getProducts: builder.query({
      query: ({ search = '', category = '', limit = 100, offset = 0 } = {}) => ({
        url: 'products',
        params: { search, category, limit, offset },
      }),
      providesTags: ['Product'],
    }),
    getCategories: builder.query({
      query: () => 'categories',
    }),
    getProduct: builder.query({
      query: (id) => `products/${id}`,
      providesTags: (_result, _error, id) => [{ type: 'Product', id }],
    }),
    getAdminProducts: builder.query({
      query: () => 'admin/products?limit=100',
      providesTags: ['Product'],
    }),
    createProduct: builder.mutation({
      query: (body) => ({ url: 'admin/products', method: 'POST', body }),
      invalidatesTags: ['Product'],
    }),
    updateProduct: builder.mutation({
      query: ({ id, ...body }) => ({ url: `admin/products/${id}`, method: 'PUT', body }),
      invalidatesTags: (_result, _error, { id }) => ['Product', { type: 'Product', id }],
    }),
    deactivateProduct: builder.mutation({
      query: (id) => ({ url: `admin/products/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Product'],
    }),
    createOrder: builder.mutation({
      query: (body) => ({ url: 'orders', method: 'POST', body }),
    }),
    getOrderHistory: builder.query({
      query: () => 'orders',
      providesTags: ['Order'],
    }),
    getAdminOrders: builder.query({
      query: ({ status = '', limit = 100, offset = 0 } = {}) => ({
        url: 'admin/orders',
        params: { status, limit, offset },
      }),
      providesTags: (result) => [
        'Order',
        ...(result?.items || []).map(({ id }) => ({ type: 'Order', id })),
      ],
    }),
    getAdminOrder: builder.query({
      query: (id) => `admin/orders/${id}`,
      providesTags: (_result, _error, id) => [{ type: 'Order', id }],
    }),
    updateAdminOrderStatus: builder.mutation({
      query: ({ id, status }) => ({
        url: `admin/orders/${id}/status`,
        method: 'PATCH',
        body: { status },
      }),
      invalidatesTags: (_result, _error, { id }) => ['Order', { type: 'Order', id }],
    }),
  }),
})

export const {
  useCreateOrderMutation,
  useGetAdminOrderQuery,
  useGetAdminOrdersQuery,
  useCreateProductMutation,
  useDeactivateProductMutation,
  useGetAdminProductsQuery,
  useGetCategoriesQuery,
  useGetOrderHistoryQuery,
  useGetProductQuery,
  useGetProductsQuery,
  useUpdateAdminOrderStatusMutation,
  useUpdateProductMutation,
} = storeApi
