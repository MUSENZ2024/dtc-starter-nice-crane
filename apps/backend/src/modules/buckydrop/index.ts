import { Module } from "@medusajs/framework/utils"
import BuckyDropModuleService from "./service"

export const BUCKYDROP_MODULE = "buckydrop"

export default Module(BUCKYDROP_MODULE, {
  service: BuckyDropModuleService,
})
