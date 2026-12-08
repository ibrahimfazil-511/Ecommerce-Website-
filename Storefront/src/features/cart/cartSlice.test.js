import assert from 'node:assert/strict'
import test from 'node:test'
import cartReducer, { addToCart, setCartQuantity } from './cartSlice.js'

const product = {
  id: 'item-1',
  name: 'Daily cup',
  pricePaisa: 250000,
  imagePath: null,
  stockQuantity: 2,
}

test('cart quantities cannot exceed available stock and zero removes the item', () => {
  let state = cartReducer(undefined, { type: 'init' })
  state = cartReducer(state, addToCart(product))
  state = cartReducer(state, addToCart(product))
  state = cartReducer(state, addToCart(product))

  assert.equal(state.items[0].quantity, 2)

  state = cartReducer(state, setCartQuantity({ id: product.id, quantity: 20 }))
  assert.equal(state.items[0].quantity, 2)

  state = cartReducer(state, setCartQuantity({ id: product.id, quantity: 0 }))
  assert.deepEqual(state.items, [])
})
