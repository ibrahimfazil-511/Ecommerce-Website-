import { configureStore } from '@reduxjs/toolkit'
import cartReducer from '../features/cart/cartSlice'
import { storeApi } from '../services/storeApi'

const cartStorageKey = 'goodform.cart.v1'

function readCart() {
  try {
    const saved = window.localStorage.getItem(cartStorageKey)
    if (!saved) return { items: [] }

    const parsed = JSON.parse(saved)
    if (!Array.isArray(parsed.items)) throw new Error('Invalid saved cart format')

    return {
      items: parsed.items.filter((item) => (
        typeof item.id === 'string'
        && typeof item.name === 'string'
        && Number.isSafeInteger(item.pricePaisa)
        && Number.isSafeInteger(item.stockQuantity)
        && Number.isSafeInteger(item.quantity)
        && item.quantity > 0
        && item.quantity <= item.stockQuantity
      )),
    }
  } catch (error) {
    console.warn('Saved cart could not be restored; starting with an empty cart.', error)
    return { items: [] }
  }
}

export const store = configureStore({
  reducer: {
    cart: cartReducer,
    [storeApi.reducerPath]: storeApi.reducer,
  },
  preloadedState: { cart: readCart() },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(storeApi.middleware),
})

store.subscribe(() => {
  try {
    window.localStorage.setItem(cartStorageKey, JSON.stringify(store.getState().cart))
  } catch (error) {
    console.warn('Cart changes could not be saved in this browser.', error)
  }
})
