import { Button, Text, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { sdk } from "../lib/sdk"

type SupplierRecord = { status: string; partner_order_no: string; shop_order_no?: string | null; fail_reason?: string | null }
type Exchange = { email_flow?: { status: string; preparing_due_at: string } | null; email_deliveries?: { stage: string; status: string; package_code?: string | null; error?: string | null }[]; id: string; display_id: number; canceled_at?: string | null; record: SupplierRecord | null;
  additional_items: { item_id: string; quantity: number; item?: { title?: string; product_title?: string; variant_title?: string } }[] }
type Preview = { fingerprint: string; payload: {
  contactName: string; contactPhone: string; email?: string; detailAddress: string; city: string; province: string; postCode?: string; country: string;
  partnerOrderNo: string; orderRemark?: string;
  productList: { productName: string; productAttribute?: string; productCount: number; productPrice: number; skuCode: string }[];
} }

const ExchangeSubmission = ({ orderId, exchange }: { orderId: string; exchange: Exchange }) => {
  const client = useQueryClient()
  const prompt = usePrompt()
  const [preview, setPreview] = useState<Preview | null>(null)
  const url = `/admin/buckydrop/orders/${orderId}/exchanges/${exchange.id}/submit`
  const previewMutation = useMutation({
    mutationFn: () => sdk.client.fetch<Preview>(url, { method: "POST", body: { dryRun: true } }),
    onSuccess: setPreview, onError: (error: Error) => { setPreview(null); toast.error(error.message) },
  })
  const sendMutation = useMutation({
    mutationFn: (fingerprint: string) => sdk.client.fetch(url, { method: "POST", body: { fingerprint } }),
    onSuccess: () => { setPreview(null); toast.success("Replacement sent to BuckyDrop") },
    onError: (error: Error) => { setPreview(null); toast.error(error.message) },
    onSettled: () => client.invalidateQueries({ queryKey: ["buckydrop-exchanges", orderId] }),
  })
  const send = async () => {
    if (!preview || sendMutation.isPending) return
    const fingerprint = preview.fingerprint
    const confirmed = await prompt({ title: "Purchase this replacement from BuckyDrop?",
      description: "This spends your BuckyDrop balance. Confirm the size, colour and address above, and that any return or additional customer payment has been handled.",
      confirmText: "Submit replacement", cancelText: "Cancel" })
    if (confirmed) sendMutation.mutate(fingerprint)
  }
  const record = exchange.record
  return <div className="flex flex-col gap-3 border-t border-ui-border-base px-6 py-4">
    <Text size="small" weight="plus">Exchange #{exchange.display_id}</Text>
    {exchange.additional_items.map(line => <Text key={line.item_id} size="small">
      {String(line.quantity)} × {line.item?.product_title || line.item?.title || line.item_id} · {line.item?.variant_title}
    </Text>)}
    {record && <>
      <Text size="small">{record.status} · {record.partner_order_no}{record.shop_order_no ? ` · ${record.shop_order_no}` : ""}</Text>
      {record.fail_reason && <Text size="small" className="text-ui-fg-error">{record.fail_reason}</Text>}
      {["submitting", "unknown", "failed"].includes(record.status) && <Text size="small" className="text-ui-fg-subtle">Check this reference in BuckyDrop before any further purchase.</Text>}
    </>}
    {exchange.email_flow && <div className="flex flex-col gap-2">
      <Text size="small" weight="plus">Exchange emails · {exchange.email_flow.status}</Text>
      {["confirmed", "preparing", "shipped", "arrived_nz"].map(stage => {
        const deliveries = exchange.email_deliveries?.filter(delivery => delivery.stage === stage) ?? []
        const label = { confirmed: "Exchange confirmed", preparing: "Replacement preparing", shipped: "Replacement shipped", arrived_nz: "Arrived in NZ" }[stage]
        return <Text key={stage} size="small" className="text-ui-fg-subtle">{label}: {deliveries.length ? deliveries.map(delivery => `${delivery.status}${delivery.package_code ? ` (${delivery.package_code})` : ""}`).join(", ") : stage === "preparing" ? `scheduled ${new Date(exchange.email_flow!.preparing_due_at).toLocaleString()}` : "waiting"}</Text>
      })}
      {exchange.email_deliveries?.filter(delivery => delivery.status === "failed" || delivery.status === "sending").map((delivery, index) => <Text key={index} size="small" className="text-ui-fg-error">{delivery.stage}: {delivery.error || "Sending or awaiting confirmation"}</Text>)}
    </div>}
    {exchange.canceled_at && <Text size="small">Exchange canceled</Text>}
    {preview && !record && <div className="flex flex-col gap-2 rounded border border-ui-border-base p-3">
      {preview.payload.productList.map((line, index) => <Text key={index} size="small">
        {line.productCount} × {line.productName} · {line.productAttribute} · SKU {line.skuCode} · ¥{line.productPrice} each
      </Text>)}
      <Text size="small">{[preview.payload.contactName, preview.payload.contactPhone, preview.payload.email,
        preview.payload.detailAddress, preview.payload.city, preview.payload.province, preview.payload.postCode, preview.payload.country].filter(Boolean).join(", ")}</Text>
      <Text size="small" className="text-ui-fg-subtle">{preview.payload.orderRemark}</Text>
    </div>}
    {!record && !exchange.canceled_at && <div className="flex flex-wrap justify-end gap-2">
      <Button size="small" variant="secondary" disabled={sendMutation.isPending} isLoading={previewMutation.isPending} onClick={() => previewMutation.mutate()}>Preview replacement</Button>
      <Button size="small" disabled={!preview || previewMutation.isPending || sendMutation.isPending} isLoading={sendMutation.isPending} onClick={send}>Submit replacement</Button>
    </div>}
  </div>
}

export const BuckyDropExchanges = ({ orderId }: { orderId: string }) => {
  const exchanges = useQuery({ queryKey: ["buckydrop-exchanges", orderId],
    queryFn: () => sdk.client.fetch<{ exchanges: Exchange[] }>(`/admin/buckydrop/orders/${orderId}/exchanges`),
    refetchInterval: 15000,
  })
  return <div>
    <div className="flex flex-col gap-2 px-6 py-4">
      <Text size="small" weight="plus">Size & colour exchanges</Text>
      <Text size="small" className="text-ui-fg-subtle">Use Summary → Create Exchange to choose the returned item and the replacement size/colour under Outbound. Confirm the exchange, then preview and submit it here. Delivery details are copied from this order.</Text>
      {exchanges.isLoading && <Text size="small">Loading exchanges…</Text>}
      {exchanges.isError && <><Text size="small" className="text-ui-fg-error">Could not load exchanges.</Text><Button size="small" variant="secondary" onClick={() => exchanges.refetch()}>Retry</Button></>}
      {exchanges.data?.exchanges.length === 0 && <Text size="small" className="text-ui-fg-subtle">No exchanges created yet.</Text>}
    </div>
    {exchanges.data?.exchanges.map(exchange => <ExchangeSubmission key={exchange.id} orderId={orderId} exchange={exchange} />)}
  </div>
}
