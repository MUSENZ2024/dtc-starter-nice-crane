import { defineRouteConfig } from "@medusajs/admin-sdk"
import { EnvelopeSolid } from "@medusajs/icons"
import { DashboardLink } from "../../components/dashboard-link"
const Page = () => <DashboardLink dashboard="marketing" />
export const config = defineRouteConfig({ label: "Email marketing", icon: EnvelopeSolid })
export default Page
