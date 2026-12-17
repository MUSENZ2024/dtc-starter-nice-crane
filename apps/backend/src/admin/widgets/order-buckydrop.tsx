import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { DetailWidgetProps, HttpTypes } from "@medusajs/framework/types"
import { Button, Container, Text, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { BuckyDropExchanges } from "../components/buckydrop-exchanges"
import { sdk } from "../lib/sdk"

type Record_ = {
  partner_order_no: string
  shop_order_no?: string | null
  status: string
  fail_reason?: string | null
}

type PreviewItem = {
  productName: string
  productAttribute?: string
  productCount: number
  productPrice: number
}

type Preview = {
  contactName: string
  contactPhone: string
  detailAddress: string
  city: string
  province: string
  postCode?: string
  productList: PreviewItem[]
}

const OrderBuckyDrop = ({ data: order }: DetailWidgetProps<HttpTypes.AdminOrder>) => {
  const queryClient = useQueryClient()
  const prompt = usePrompt()
  const [preview, setPreview] = useState<Preview | null>(null)
  const url = `/admin/buckydrop/orders/${order.id}`

  const status = useQuery({
    queryKey: ["buckydrop-order", order.id],
    queryFn: () => sdk.client.fetch<{ record: Record_ | null }>(url),
  })

  const previewMutation = useMutation({
    mutationFn: () =>
      sdk.client.fetch<{ payload: Preview }>(`${url}/submit`, { method: "POST", body: { dryRun: true } }),
    onSuccess: (r) => setPreview(r.payload),
    onError: (e: Error) => toast.error(e.message),
  })

  const sendMutation = useMutation({
    mutationFn: () => sdk.client.fetch(`${url}/submit`, { method: "POST", body: {} }),
    onSuccess: () => {
      toast.success("Sent to BuckyDrop")
      setPreview(null)
    },
    onError: (e: Error) => toast.error(e.message),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["buckydrop-order", order.id] }),
  })

  const send = async () => {
    const ok = await prompt({
      title: "Send this order to BuckyDrop?",
      description:
        "This is a real purchase order and can spend your BuckyDrop balance. Check the customer has paid and the preview is correct.",
      confirmText: "Send order",
      cancelText: "Cancel",
    })
    if (ok) sendMutation.mutate()
  }

  const record = status.data?.record
  const canSend = !status.isLoading && !status.isError && (!record || record.status === "failed")

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Text size="small" leading="compact" weight="plus">BuckyDrop</Text>
        <Text size="small" leading="compact" className="text-ui-fg-subtle">
          {status.isLoading
            ? "Loading..."
            : status.isError
              ? "Could not load BuckyDrop status"
              : record
                ? `${record.status} · ${record.partner_order_no}${record.shop_order_no ? ` · ${record.shop_order_no}` : ""}`
                : "Not sent yet"}
        </Text>
        {record?.fail_reason && (
          <Text size="small" leading="compact" className="text-ui-fg-error">{record.fail_reason}</Text>
        )}
      </div>
      {preview && (
        <div className="flex flex-col gap-2 px-6 py-4">
          {preview.productList.map((p, i) => (
            <Text key={i} size="small" leading="compact">
              {p.productCount} × {p.productName} — supplier: {p.productAttribute} — ¥{p.productPrice} each
            </Text>
          ))}
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            {[preview.contactName, preview.contactPhone, preview.detailAddress, preview.province, preview.city, preview.postCode]
              .filter(Boolean)
              .join(", ")}
          </Text>
        </div>
      )}
      {canSend && (
        <div className="flex justify-end gap-2 px-6 py-4">
          <Button size="small" variant="secondary" isLoading={previewMutation.isPending} onClick={() => previewMutation.mutate()}>
            Preview
          </Button>
          <Button size="small" disabled={!preview || sendMutation.isPending} isLoading={sendMutation.isPending} onClick={send}>
            Send to BuckyDrop
          </Button>
        </div>
      )}
      <BuckyDropExchanges key={order.id} orderId={order.id} />
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "order.details.side.after",
})

export default OrderBuckyDrop
