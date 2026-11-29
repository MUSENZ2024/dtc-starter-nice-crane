import { createWorkflow, when, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { acquireLockStep, releaseLockStep, addToCartWorkflow } from "@medusajs/medusa/core-flows"
import { validateBirkenstockDuoStep, type AddDuoInput } from "./steps/validate-birkenstock-duo"

export const addBirkenstockDuoWorkflow = createWorkflow("add-birkenstock-duo", function (input: AddDuoInput) {
  acquireLockStep({ key: input.cart_id, timeout: 5, ttl: 30 })
  const selection = validateBirkenstockDuoStep(input)
  when(selection, data => !data.alreadyAdded).then(() => {
    addToCartWorkflow.runAsStep({ input: { cart_id: input.cart_id, items: selection.items } })
  })
  releaseLockStep({ key: input.cart_id })
  return new WorkflowResponse({ cart_id: input.cart_id })
})
