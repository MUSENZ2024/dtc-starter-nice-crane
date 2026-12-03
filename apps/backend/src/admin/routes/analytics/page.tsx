import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ChartBar } from "@medusajs/icons"
import { DashboardLink } from "../../components/dashboard-link"
const Page = () => <DashboardLink dashboard="analytics" />
export const config = defineRouteConfig({ label: "Analytics dashboard", icon: ChartBar })
export default Page
