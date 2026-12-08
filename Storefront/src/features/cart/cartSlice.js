import { createSlice } from '@reduxjs/toolkit'

const cartSlice = createSlice({
  name: 'cart',
  initialState: { items: [] },
  reducers: {
    addToCart(state, action) {
      const product = action.payload
      const current = state.items.find((item) => item.id === product.id)
      if (current) {
        current.quantity = Math.min(current.stockQuantity, current.quantity + 1)
      } else if (product.stockQuantity > 0) {
        state.items.push({
          id: product.id,
          name: product.name,
          pricePaisa: product.pricePaisa,
          imagePath: product.imagePath,
          stockQuantity: product.stockQuantity,
          quantity: 1,
        })
      }
    },
    setCartQuantity(state, action) {
      const { id, quantity } = action.payload
      const item = state.items.find((entry) => entry.id === id)
      if (!item) return
      if (quantity < 1) {
        state.items = state.items.filter((entry) => entry.id !== id)
      } else {
        item.quantity = Math.min(item.stockQuantity, quantity)
      }
    },
    removeFromCart(state, action) {
      state.items = state.items.filter((item) => item.id !== action.payload)
    },
    clearCart(state) {
      state.items = []
    },
  },
})

export const {
  addToCart,
  clearCart,
  removeFromCart,
  setCartQuantity,
} = cartSlice.actions

export default cartSlice.reducer
