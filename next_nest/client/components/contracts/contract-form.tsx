"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useRef, useState, type FormEvent } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DateInput } from "@/components/ui/date-input"
import { Input } from "@/components/ui/input"
import { MoneyInput } from "@/components/ui/money-input"
import { Label } from "@/components/ui/label"
import { invoiceKeys } from "@/hooks/use-invoices"
import { occupantKeys } from "@/hooks/use-occupants"
import { roomKeys } from "@/hooks/use-rooms"
import { api, errorCode, errorMessage, fieldErrors, type ApiData } from "@/lib/api"
import { formatDateRange, todayIsoDate } from "@/lib/format"
import type { InvoiceSummary } from "@/lib/types/billing"
import type { Room } from "@/lib/types/room"
import { ServicesPicker, toServiceInputs, type ServiceSelection } from "./services-picker"

const meters = [
  { meterType: "ELECTRICITY", label: "Chỉ số điện bàn giao" },
  { meterType: "WATER", label: "Chỉ số nước bàn giao" },
] as const

type Terms = {
  contractNumber: string | null
  signedOn: string
  startDate: string
  endDate: string
  monthlyRent: number
  rentCycleMonths: number
  deposit: number
  initialReadings: { meterType: string; reading: number }[]
}
type Contract = Terms & { roomId: string }
type TenantAccount = { username: string; temporaryPassword: string | null }

export function ContractForm({ room, contractId }: { room: Room; contractId?: string }) {
  const contract = useQuery({
    queryKey: ["contracts", contractId],
    queryFn: async () => (await api.get<ApiData<Contract>>(`/contracts/${contractId}`)).data.data,
    enabled: Boolean(contractId),
  })
  if (!contractId) return <ContractFields room={room} />
  if (contract.isPending) return <p>Đang tải hợp đồng…</p>
  if (contract.isError) return <p role="alert">{errorMessage(contract.error, "Không tải được hợp đồng")}</p>
  if (contract.data.roomId !== room.id) return <p role="alert">Hợp đồng không thuộc phòng này.</p>
  return <ContractFields room={room} contractId={contractId} contract={contract.data} />
}

function ContractFields({ room, contractId, contract }: { room: Room; contractId?: string; contract?: Contract }) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const attempt = useRef<{ payload: string; key: string } | null>(null)
  const submitting = useRef(false)
  const [busy, setBusy] = useState(false)
  const [suggesting, setSuggesting] = useState(false)
  const [username, setUsername] = useState("")
  const [phone, setPhone] = useState("")
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [message, setMessage] = useState("")
  const [account, setAccount] = useState<TenantAccount | null>(null)
  const [cycleInvoice, setCycleInvoice] = useState<InvoiceSummary | null>(null)
  const [copied, setCopied] = useState(false)
  const [services, setServices] = useState<ServiceSelection>({})

  async function suggestUsername() {
    setSuggesting(true)
    setErrors((current) => ({ ...current, tenantUsername: "" }))
    try {
      const result = await api.get<ApiData<{ username: string }>>("/contracts/tenant-username", { params: { phone } })
      setUsername(result.data.data.username)
    } catch (error) {
      setErrors((current) => ({ ...current, tenantUsername: errorMessage(error, "Không lấy được tên gợi ý") }))
    } finally {
      setSuggesting(false)
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting.current || account) return
    const data = new FormData(event.currentTarget)
    const read = (name: string) => String(data.get(name) ?? "").trim()
    const initialReadings = meters.flatMap(({ meterType }) => {
      const reading = read(meterType)
      return reading === "" ? [] : [{ meterType, reading: Number(reading) }]
    })
    const terms: Terms = {
      contractNumber: read("contractNumber") || null,
      signedOn: read("signedOn"),
      startDate: read("startDate"),
      endDate: read("endDate"),
      monthlyRent: Number(read("monthlyRent")),
      rentCycleMonths: Number(read("rentCycleMonths")),
      deposit: Number(read("deposit")),
      initialReadings,
    }
    // AC-07-04: chỉ rõ từng trường bắt buộc còn thiếu
    const invalid: Record<string, string> = {}
    const need = (key: string, value: string) => {
      if (!value) invalid[key] = "Vui lòng nhập trường này"
    }
    need("signedOn", terms.signedOn)
    need("startDate", terms.startDate)
    need("endDate", terms.endDate)
    need("monthlyRent", read("monthlyRent"))
    need("deposit", read("deposit"))
    if (!Number.isInteger(terms.rentCycleMonths) || terms.rentCycleMonths < 1 || terms.rentCycleMonths > 12) {
      invalid.rentCycleMonths = "Chu kỳ thu tiền phòng phải từ 1 đến 12 tháng"
    }
    meters.forEach(({ meterType }, index) => need(`initialReadings[${index}].reading`, read(meterType)))
    const serviceResult = contractId ? null : toServiceInputs(services)
    if (serviceResult && "error" in serviceResult) invalid.services = serviceResult.error
    if (!contractId) {
      need("primaryTenant.fullName", read("fullName"))
      need("primaryTenant.dateOfBirth", read("dateOfBirth"))
      need("primaryTenant.idNumber", read("idNumber"))
      need("primaryTenant.hometown", read("hometown"))
      need("tenantUsername", username.trim())
      if (read("idNumber") && !/^\d{12}$/.test(read("idNumber"))) {
        invalid["primaryTenant.idNumber"] = "Số CCCD phải gồm đúng 12 chữ số"
      }
      if (phone.trim() && !/^0\d{9}$/.test(phone.trim())) {
        invalid["primaryTenant.phone"] = "Số điện thoại gồm 10 chữ số, bắt đầu bằng 0"
      }
    }
    if (Object.keys(invalid).length > 0) {
      setErrors(invalid)
      setMessage("Vui lòng nhập đầy đủ và đúng các trường được đánh dấu.")
      return
    }
    if (terms.endDate <= terms.startDate) {
      setErrors({ endDate: "Ngày kết thúc hợp đồng phải sau ngày bắt đầu!" })
      setMessage("")
      return
    }

    submitting.current = true
    setBusy(true)
    setErrors({})
    setMessage("")
    try {
      if (contractId && contract) {
        const changes = Object.fromEntries(Object.entries(terms).filter(([key, value]) =>
          JSON.stringify(value) !== JSON.stringify(key === "rentCycleMonths" ? contract.rentCycleMonths ?? 1 : contract[key as keyof Terms]),
        ))
        if (Object.keys(changes).length > 0) await api.patch(`/contracts/${contractId}`, changes)
      } else {
        const payload = {
          ...terms,
          roomId: room.id,
          primaryTenant: {
            fullName: read("fullName"),
            dateOfBirth: read("dateOfBirth"),
            hometown: read("hometown"),
            idNumber: read("idNumber"),
            phone: phone.trim() || null,
          },
          tenantUsername: username.trim(),
          services: serviceResult && "services" in serviceResult ? serviceResult.services : [],
        }
        const serialized = JSON.stringify(payload)
        if (attempt.current?.payload !== serialized) {
          attempt.current = { payload: serialized, key: crypto.randomUUID() }
        }
        const result = await api.post<ApiData<{ tenantAccount: TenantAccount; rentCycleInvoice: InvoiceSummary | null }>>("/contracts", payload, {
          headers: { "Idempotency-Key": attempt.current.key },
        })
        setAccount(result.data.data.tenantAccount)
        setCycleInvoice(result.data.data.rentCycleInvoice)
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: roomKeys.all }),
        queryClient.invalidateQueries({ queryKey: occupantKeys.all }),
        queryClient.invalidateQueries({ queryKey: ["contracts"] }),
        queryClient.invalidateQueries({ queryKey: invoiceKeys.all }),
      ])
      toast.success(contractId ? "Cập nhật hợp đồng thành công!" : "Tạo hợp đồng và cấp tài khoản người thuê thành công!")
      if (contractId) router.push("/rooms")
    } catch (error) {
      const fields = Object.fromEntries(fieldErrors(error).map(({ field, message }) => [field, message]))
      const serviceError = fieldErrors(error).find(({ field }) => field.startsWith("services"))
      if (serviceError) fields.services = serviceError.message
      const code = errorCode(error)
      if (code === "ID_NUMBER_TAKEN") fields["primaryTenant.idNumber"] = errorMessage(error)
      if (code === "USERNAME_TAKEN") fields.tenantUsername = errorMessage(error)
      if (code === "CONTRACT_NUMBER_TAKEN") fields.contractNumber = errorMessage(error)
      setErrors(fields)
      setMessage(errorMessage(error, "Không lưu được hợp đồng. Vui lòng thử lại."))
    } finally {
      submitting.current = false
      setBusy(false)
    }
  }

  return (
    <>
      <form onSubmit={submit} noValidate className="space-y-6">
        {message && <p role="alert" className="rounded-md border border-destructive p-3 text-destructive">{message}</p>}
        <fieldset disabled={busy || Boolean(account)} className="space-y-6">
          <Card>
            <CardHeader><CardTitle>Thông tin hợp đồng</CardTitle></CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <Field name="contractNumber" label="Số hợp đồng giấy" maxLength={50} defaultValue={contract?.contractNumber ?? ""} error={errors.contractNumber} />
              <DateField name="signedOn" label="Ngày ký" required defaultValue={contract?.signedOn} error={errors.signedOn} />
              <DateField name="startDate" label="Ngày bắt đầu thuê" required defaultValue={contract?.startDate} error={errors.startDate} />
              <DateField name="endDate" label="Ngày kết thúc thuê" required defaultValue={contract?.endDate} error={errors.endDate} />
              <MoneyField name="monthlyRent" label="Giá thuê hàng tháng (đồng)" required defaultValue={contract?.monthlyRent ?? (room.listedPrice || undefined)} error={errors.monthlyRent} />
              <MoneyField name="deposit" label="Tiền đặt cọc (đồng)" required defaultValue={contract?.deposit} error={errors.deposit} />
              <Field name="rentCycleMonths" label="Chu kỳ thu tiền phòng (tháng)" type="number" min={1} max={12} step={1} required defaultValue={contract?.rentCycleMonths ?? 1} error={errors.rentCycleMonths} />
              <p className="self-center text-sm text-muted-foreground">Từ 2 tháng, tiền phòng được lập hóa đơn riêng đầu chu kỳ. Điện, nước và dịch vụ vẫn thu hàng tháng.</p>
              {meters.map(({ meterType, label }, index) => (
                <Field key={meterType} name={meterType} label={label} type="number" min={0} max={2_000_000_000} required
                  defaultValue={contract?.initialReadings.find((item) => item.meterType === meterType)?.reading}
                  error={errors[`initialReadings[${index}].reading`]} />
              ))}
              {errors.initialReadings && <p className="text-sm text-destructive sm:col-span-2">{errors.initialReadings}</p>}
            </CardContent>
          </Card>
          {!contractId && (
            <Card>
              <CardHeader><CardTitle>Người đứng tên hợp đồng</CardTitle></CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <Field name="fullName" label="Họ và tên" required maxLength={100} error={errors["primaryTenant.fullName"]} />
                <DateField name="dateOfBirth" label="Ngày sinh" required max={todayIsoDate()} error={errors["primaryTenant.dateOfBirth"]} />
                <Field name="idNumber" label="Số căn cước công dân" inputMode="numeric" pattern="[0-9]{12}" required error={errors["primaryTenant.idNumber"]} />
                <Field name="phone" label="Số điện thoại" type="tel" pattern="0[0-9]{9}" value={phone} onChange={(event) => setPhone(event.target.value)} disabled={suggesting} error={errors["primaryTenant.phone"]} />
                <Field name="hometown" label="Quê quán" required maxLength={200} error={errors["primaryTenant.hometown"]} />
                <div className="space-y-2">
                  <Field name="tenantUsername" label="Tên đăng nhập người thuê" pattern="[A-Za-z0-9._]{3,50}" required value={username}
                    onChange={(event) => setUsername(event.target.value)} disabled={suggesting} error={errors.tenantUsername} />
                  <Button type="button" variant="outline" disabled={suggesting || !/^0\d{9}$/.test(phone)} onClick={suggestUsername}>
                    {suggesting ? "Đang lấy tên…" : "Gợi ý từ số điện thoại"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
          {!contractId && (
            <Card>
              <CardHeader>
                <CardTitle>Dịch vụ đăng ký</CardTitle>
                <CardDescription>
                  Khoản thu tùy chọn như gửi xe, internet; tính vào hóa đơn tháng từ kỳ bắt đầu thuê. Đổi sau ở trang chi tiết hợp đồng.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ServicesPicker idPrefix="contract-service" value={services} onChange={setServices}
                  disabled={busy || Boolean(account)} error={errors.services} />
              </CardContent>
            </Card>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button asChild variant="outline"><Link href="/rooms">Quay lại danh sách phòng</Link></Button>
            <Button type="submit" disabled={suggesting}>{busy ? "Đang lưu…" : "Lưu hợp đồng"}</Button>
          </div>
        </fieldset>
      </form>
      <Dialog open={Boolean(account)} onOpenChange={(open) => { if (!open) router.push("/rooms") }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Đã cấp tài khoản người thuê</DialogTitle>
            <DialogDescription>
              {account?.temporaryPassword
                ? "Mật khẩu tạm chỉ hiện ở lần lưu đầu tiên. Hãy sao chép để bàn giao cho người thuê."
                : "Hợp đồng đã được lưu. Nếu chưa kịp lưu mật khẩu tạm, Quản lý cần cấp lại mật khẩu cho tài khoản này."}
            </DialogDescription>
          </DialogHeader>
          {account && (
            <dl className="space-y-2">
              <div><dt className="text-sm text-muted-foreground">Tên đăng nhập</dt><dd>{account.username}</dd></div>
              {account.temporaryPassword && <div><dt className="text-sm text-muted-foreground">Mật khẩu tạm</dt><dd className="font-mono">{account.temporaryPassword}</dd></div>}
            </dl>
          )}
          {cycleInvoice && (
            <div className="space-y-1 rounded-md border p-3 text-sm">
              <p>Đã lập hóa đơn tiền phòng {cycleInvoice.code}</p>
              <p className="text-muted-foreground">{formatDateRange(cycleInvoice.coverageFrom, cycleInvoice.coverageTo)}</p>
              <Link className="text-primary underline" href={`/invoices/${cycleInvoice.id}`}>Xem hóa đơn tiền phòng</Link>
            </div>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            {account?.temporaryPassword && (
              <Button type="button" variant="outline" onClick={async () => {
                try {
                  await navigator.clipboard.writeText(`${account.username}\n${account.temporaryPassword}`)
                  setCopied(true)
                } catch {
                  toast.error("Không sao chép được. Vui lòng sao chép thông tin trên màn hình.")
                }
              }}>{copied ? "Đã sao chép" : "Sao chép thông tin"}</Button>
            )}
            <Button asChild><Link href="/rooms">Về danh sách phòng</Link></Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

function Field({ name, label, error, ...props }: React.ComponentProps<typeof Input> & {
  name: string
  label: string
  error?: string
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={name}>{label}{props.required ? " *" : ""}</Label>
      <Input id={name} name={name} aria-invalid={Boolean(error)} aria-describedby={error ? `${name}-error` : undefined} {...props} />
      {error && <p id={`${name}-error`} className="text-sm text-destructive">{error}</p>}
    </div>
  )
}

function DateField({ name, label, error, ...props }: React.ComponentProps<typeof DateInput> & {
  name: string
  label: string
  error?: string
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={name}>{label}{props.required ? " *" : ""}</Label>
      <DateInput id={name} name={name} aria-invalid={Boolean(error)} aria-describedby={error ? `${name}-error` : undefined} {...props} />
      {error && <p id={`${name}-error`} className="text-sm text-destructive">{error}</p>}
    </div>
  )
}

function MoneyField({ name, label, error, ...props }: React.ComponentProps<typeof MoneyInput> & {
  name: string
  label: string
  error?: string
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={name}>{label}{props.required ? " *" : ""}</Label>
      <MoneyInput id={name} name={name} aria-invalid={Boolean(error)} aria-describedby={error ? `${name}-error` : undefined} {...props} />
      {error && <p id={`${name}-error`} className="text-sm text-destructive">{error}</p>}
    </div>
  )
}
