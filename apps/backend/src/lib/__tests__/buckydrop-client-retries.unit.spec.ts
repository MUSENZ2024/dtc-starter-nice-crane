import { BuckyDropClient } from "../../modules/buckydrop/client"
const read = "/api/rest/v2/adapt/adaptation/order/detail"
let account = 0
const client = () => new BuckyDropClient({ appCode: `test-${++account}`, appSecret: "test", baseUrl: "https://example.test" })
beforeEach(() => jest.useFakeTimers())
afterEach(() => jest.useRealTimers())
it("paces concurrent reads and regenerates requests", async () => {
  const c = client(), times: number[] = []
  c.post = jest.fn(async () => { times.push(Date.now()); return { success: true, code: 0, data: {} } }) as any
  const result = Promise.all([c.call(read, {}), c.call(read, {}), c.call(read, {})])
  await jest.runAllTimersAsync(); await result
  expect(times[1] - times[0]).toBeGreaterThanOrEqual(2000)
  expect(times[2] - times[1]).toBeGreaterThanOrEqual(2000)
})
it("backs off and retries a rate-limited read", async () => {
  const c = client()
  c.post = jest.fn().mockResolvedValueOnce({ success: false, code: 70000015 }).mockResolvedValueOnce({ success: true, data: { ok: true } })
  const result = c.call(read, {})
  await jest.runAllTimersAsync()
  await expect(result).resolves.toEqual({ ok: true })
  expect(c.post).toHaveBeenCalledTimes(2)
})
it("does not retry purchase writes", async () => {
  const c = client()
  c.post = jest.fn().mockResolvedValue({ success: false, code: 70000015 })
  await expect(c.call("/create-order", {})).rejects.toThrow("70000015")
  expect(c.post).toHaveBeenCalledTimes(1)
})
it("does not repeatedly retry a daily quota or ownership denial", async () => {
  const c = client()
  c.post = jest.fn().mockResolvedValue({ success: false, code: 70000022 })
  const result = c.call(read, {}).catch(e => e)
  await jest.runAllTimersAsync()
  expect(await result).toMatchObject({ code: 70000022 })
  expect(c.post).toHaveBeenCalledTimes(1)
})
it("retries transient network failures only for reads", async () => {
  const c = client()
  c.post = jest.fn().mockRejectedValueOnce(new TypeError("fetch failed")).mockResolvedValueOnce({ success: true, data: "ok" })
  const result = c.call(read, {})
  await jest.runAllTimersAsync()
  await expect(result).resolves.toBe("ok")
})
