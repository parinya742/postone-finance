export interface Permission {
  id: number
  name: string
  slug: string
  description: string | null
  module: string
  action: string
  is_active: boolean
  created_at: string
}

export interface Role {
  id: number
  name: string
  slug: string
  description: string | null
  level: number
  color: string
  is_active: boolean
  is_system: boolean
  users_count?: number
  permissions?: Permission[]
  created_at: string
}

export interface User {
  id: number
  name: string
  username: string | null
  email: string
  avatar: string | null
  status: 'active' | 'inactive' | 'suspended' | 'pending'
  last_login_at: string | null
  roles?: Role[]
  roles_count?: number
  created_at: string
}

export interface AuthState {
  user: User | null
  roles: { id: number; name: string; slug: string; color: string }[]
  permissions: string[]
}

export interface PaginatedResponse<T> {
  data: T[]
  current_page: number
  last_page: number
  per_page: number
  total: number
}

export interface PostoneAccountType {
  id: number
  name: string
  status: string
  description: string | null
  shop_id: number | null
  created_at: string | null
}

export interface PostoneSession {
  id: number
  username: string
  postone_uid: string | null
  login_at: string | null
  last_used_at: string | null
  updated_at: string | null
  status: string
}

export interface PostoneExportFile {
  id: number
  account_name: string | null
  shop_id: string | null
  file_name: string | null
  s3_url: string | null
  row_count: number | null
  filter_range: string | null
  created_at: string | null
}

export interface PostoneShipment {
  label_id: string
  customer_name: string | null
  product_details: string | null
  cod_amount: string | null
  shipping_by: string | null
  shipping_cost: string | null
  tracking_no: string | null
  due_date: string | null
  latest_status: string | null
  updated_at: string | null
  account_type_id: number | null
  pi_number: string | null
  so_number: string | null
  channel: string | null
  last_export_file_id: number | null
  account_type?: PostoneAccountType
  export_file?: PostoneExportFile
}

export interface LineGroupMedia {
  id: number
  group_id: string
  message_id: string
  file_url: string
  file_extension: string | null
  content_type: string
  width: number | null
  height: number | null
  duration_ms: number | null
  created_at: string | null
  deleted_at: string | null
  imported_by: string | null
}

export interface LineGroupFile {
  id: number
  group_id: string | null
  message_id: string | null
  original_file_name: string | null
  file_url: string | null
  created_at: string | null
  file_extension: string | null
  content_type: string | null
  source_type: string | null
  is_active: boolean
  extracted_files_count?: number
  // แก้วันที่รับฝากของทั้งไฟล์ (applied to its rows in thailand_post_acceptance)
  deposit_date: string | null
  deposit_date_note: string | null
  deposit_date_updated_by: string | null
  deposit_date_updated_at: string | null
  // From the file's rows: parcel count + current deposit-date range (YYYY-MM-DD)
  parcel_count?: number
  service_fee_total?: number
  deposit_date_min?: string | null
  deposit_date_max?: string | null
}

/** State of a file's deposit date, before/after one change (audit_logs payload) */
export interface DepositDateState {
  deposit_date: string | null
  note: string | null
  rows: { parcels: number; date_min: string | null; date_max: string | null; service_fee_total: number }
}

/** GET /line-files/deposit-date-history — one edit (update) or rollback (reset) of a file's deposit date */
export interface DepositDateHistoryEntry {
  id: number
  user_name: string | null
  action: 'update_deposit_date' | 'reset_deposit_date'
  target_id: number
  target_name: string | null
  payload: { before: DepositDateState; after: DepositDateState; rows_affected: number; note: string | null } | null
  created_at: string
}

/** line_group_files fields eager-loaded on each รายการพัสดุไฟล์บริการ row */
export type LineGroupFileDepositEdit = Pick<LineGroupFile, 'id' | 'deposit_date' | 'deposit_date_note' | 'deposit_date_updated_by' | 'deposit_date_updated_at'>

export interface ImportResult {
  message: string
  file_id: number
  inserted: number
  updated: number
  skipped: number
  errors: string[]
}

export interface ReExtractResult {
  message: string
  total: number
  processed: number
  failed: number
  inserted: number
  updated: number
  skipped: number
  errors: string[]
}

export interface LineGroupFileNote {
  id: number
  line_group_file_id: number
  note: string
  user_id: number | null
  user_name: string
  created_at: string
  updated_at: string
}

export interface LineGroupExtractedFile {
  id: number
  parent_file_id: number | null
  extracted_file_id: number | null
  message_id: string | null
  file_name: string | null
  file_extension: string | null
  file_type: string | null
  created_at: string | null
  s3_url: string | null
  parent_file?: LineGroupFile
}

export interface ShipmentAcceptanceJoin {
  // Thailand Post (base — always present)
  barcode: string
  office_code: string | null
  office_name: string | null
  print_datetime: string | null
  tr_number: string | null
  deposit_datetime: string | null
  recipient_name: string | null
  destination: string | null
  destination_code: string | null
  destination_name: string | null
  weight_grams: number | null
  recipient_phone: string | null
  service_name: string | null
  service_fee: number | null
  thpa_cod_amount: number | null
  wallet_phone: string | null
  sender_name: string | null
  // Postone fields (null when unmatched)
  label_id: string | null
  customer_name: string | null
  product_details: string | null
  pi_number: string | null
  so_number: string | null
  ps_cod_amount: string | null
  shipping_by: string | null
  shipping_cost: string | null
  tracking_no: string | null
  due_date: string | null
  latest_status: string | null
  // Calculated EMS cost (non-null only when service_name contains EMS)
  ems_calculated_cost: number | null
  dl_calculated_cost: number | null
  account_type_name: string | null
}

export interface ShipmentAcceptanceResponse extends PaginatedResponse<ShipmentAcceptanceJoin> {
  total_all: number
  matched_count: number
  unmatched_count: number
}

export interface LineSoJoin {
  // LINE file (thailand_post_acceptance) — always present
  barcode: string
  deposit_datetime: string | null
  destination_code: string | null
  destination_name: string | null
  weight_grams: number | null
  service_name: string | null
  service_fee: number | null
  // Postone (null when no match)
  pi_number: string | null
  customer_name: string | null
  product_details: string | null
  // ISCODE SO_Head (null when no match)
  SODate: string | null
  NumOfItem: number | null
  PINo: string | null
  DINo: string | null
  DTNo?: string | null
  SoNo: string | null
  PONo: string | null
  CustID: string | null
  CustName: string | null
  FieldSaleID: string | null
  FieldSaleName: string | null
  CreateBy: string | null
  CreateByName: string | null
  DocRemark: string | null
  ACCRemark: string | null
  // Special Postal Zone (null when destination_name has no match)
  special_zone_rate: number | null
  account_type_name?: string | null
  Area?: string | null
  Department?: string | null
  MatchSource?: 'Replication' | 'Base เก่า' | null
  // Where the row comes from (line-so-replication only)
  parent_file_id?: number | null
  parent_file_name?: string | null
  source_file?: string | null
  last_export_file_id?: number | null
  export_file_name?: string | null
  // Calculated EMS cost (non-null only when service_name contains EMS)
  ems_calculated_cost: number | null
  dl_calculated_cost: number | null
}

export interface SoHead {
  SODate: string | null
  NumOfItem: number | null
  PINo: string | null
  DINo: string | null
  SoNo: string | null
  PONo: string | null
  CustID: string | null
  CustName: string | null
  FieldSaleID: string | null
  FieldSaleName: string | null
  DocRemark: string | null
  CreateBy: string | null
  CreateByName: string | null
  ACCRemark: string | null
}

export interface SoDocument {
  SODate: string | null
  SONo: string | null
  SOStatus: string | null
  OODate: string | null
  OONo: string | null
  IODate: string | null
  IONo: string | null
  PIDate: string | null
  PINo: string | null
  PIStatus: string | null
  SourceType: 'SO' | 'OO' | 'IO' | 'Other'
  DINo: string | null
  SINo: string | null
  DTNo: string | null
  RefPONo: string | null
  CustId: string | null
  CustType: string | null
  CustName: string | null
  CountItem: number | null
  SaleReptId: string | null
  SaleReptName: string | null
  CreateBy: string | null
  CreateByName: string | null
  SORemark: string | null
  ACCRemark: string | null
}

export interface EmsRate {
  id: number
  weight: number
  rate: number
  created_at: string | null
  updated_at: string | null
}

export interface EmsRatesResponse {
  data: EmsRate[]
  offset: number
}

export interface DomesticLetterRate {
  id: number
  weight: number
  rate: number
  created_at: string | null
  updated_at: string | null
}

export interface DomesticLetterRatesResponse {
  data: DomesticLetterRate[]
  offset: number
}

export interface SpecialPostalZone {
  id: number
  seq: number
  area_group: number
  province: string
  office_name: string
  postal_code: string
  area_description: string | null
  rate: number
  created_at: string | null
  updated_at: string | null
}

export interface LazadaSessionLog {
  id: number
  run_id: string
  platform: string
  seller_key: string
  shop_name: string | null
  status: string
  live: string | null
  asc_uid: string | null
  reason: string | null
  triggered_by: string
  duration_ms: number | null
  created_at: string
}

export interface LazadaSession {
  id: number
  seller_key: string
  shop_name: string | null
  cookie_length: number
  cookie_preview: string | null
  updated_at: string | null
  days_ago: number | null
  status: 'active' | 'warning' | 'expired' | 'unknown'
  bank_name_th: string | null
  bank_account_name: string | null
  bank_account_number: string | null
}

export interface ShopeeSessionLog {
  id: number
  run_id: string
  seller_key: string
  shop_name: string | null
  status: string
  missing: string | null
  reason: string | null
  triggered_by: string
  duration_ms: number | null
  created_at: string
}

export interface ShopeeSession {
  id: number
  seller_key: string
  shop_name: string | null
  cookie_length: number
  cookie_preview: string | null
  updated_at: string | null
  days_ago: number | null
  status: 'active' | 'warning' | 'expired' | 'unknown'
}

export interface LazadaInvoices {
  id: number
  seller_key: string
  shop_name: string | null
  invoice_no: string
  invoice_type: string
  provider: string
  invoice_date: string
  invoice_period: string
  s3_url: string
}

export interface MasterBank {
  id: number
  bank_code: string
  swift_code: string | null
  bank_name_th: string | null
  bank_name_en: string | null
}

export interface LazadaShop {
  id: number
  shop_name: string
  app_key: string
  app_secret: string
  access_token: string | null
  refresh_token: string | null
  access_token_expires_at: string | null
  seller_id: string
  short_code: string
  is_active: boolean
  bank_id: number | null
  bank_account_name: string | null
  bank_account_number: string | null
  bank_name_th: string | null
  bank_name_en: string | null
  created_at: string | null
  updated_at: string | null
}

// รายงานคำสั่งซื้อ Lazada (n8n: Lazada Export Orders (Cookies)) — one row per order item
type Money = string | number | null

export interface LazadaOrder {
  id: number
  file_id: number | null
  short_code: string | null
  shop_name: string | null
  seller_id: string | null
  order_item_id: string | null
  order_number: string | null
  order_type: string | null
  delivery_type: string | null
  guarantee: string | null
  seller_sku: string | null
  lazada_sku: string | null
  item_name: string | null
  variation: string | null
  status: string | null
  create_time: string | null
  update_time: string | null
  rts_sla: string | null
  tts_sla: string | null
  delivered_date: string | null
  promised_shipping_time: string | null
  pay_method: string | null
  paid_price: Money
  unit_price: Money
  seller_discount_total: Money
  platform_discount_total: Money
  shipping_fee: Money
  wallet_credit: Money
  bundle_discount: Money
  refund_amount: Money
  shipping_provider: string | null
  shipping_provider_type: string | null
  shipment_type_name: string | null
  tracking_code: string | null
  shipping_provider_fm: string | null
  tracking_code_fm: string | null
  shipping_city: string | null
  shipping_post_code: string | null
  shipping_region: string | null
  shipping_country: string | null
  invoice_required: string | null
  invoice_number: string | null
  premium: string | null
  semi_managed: string | null
  fulfillment_required: string | null
  bundle_id: string | null
  buyer_failed_delivery_reason: string | null
  seller_note: string | null
  synced_at: string | null
  file_name: string | null
  file_url: string | null
  file_start_date: string | null
  file_end_date: string | null
}

export interface LazadaOrderSummary {
  line_count: number
  order_count: number
  unit_price: Money
  paid_price: Money
  shipping_fee: Money
  seller_discount: Money
  platform_discount: Money
  refund_amount: Money
}

export interface LazadaOrderFile {
  id: number
  shop_name: string | null
  short_code: string | null
  seller_id: string | null
  task_id: number | null
  start_date: string | null
  end_date: string | null
  lazada_file_url: string | null
  file_name: string | null
  s3_url: string | null
  order_line_count: number | null
  row_count: number | null
  order_count: number | null
  stored_line_count: number
  status: string | null
  error_msg: string | null
  created_at: string | null
  updated_at: string | null
}

// รายการ Ads Lazada — ad wallet transactions (amount < 0 = charge, > 0 = top-up / voucher)
export interface LazadaAdsTransaction {
  id: number
  file_id: number | null
  short_code: string | null
  shop_name: string | null
  seller_id: string | null
  member_id: string | null
  transaction_id: string | null
  deal_time: string | null
  wallet_type: string | null
  segmentation: string | null
  category: string | null
  sub_category: string | null
  sub_category_id: number | null
  capital_flow: number | null
  capital_channel: string | null
  amount: Money
  currency: string | null
  status: string | null
  action: string | null
  voucher_name: string | null
  voucher_id: string | null
  synced_at: string | null
  detail: Record<string, string | null> | null
  file_name: string | null
  file_url: string | null
}

export interface LazadaAdsBreakdown { name: string | null; tx_count: number; amount: Money }

export interface LazadaAdsSummary { tx_count: number; charged: Money; received: Money; net: Money }

export interface LazadaAdsFile {
  id: number
  shop_name: string | null
  short_code: string | null
  seller_id: string | null
  start_date: string | null
  end_date: string | null
  file_name: string | null
  s3_url: string | null
  row_count: number | null
  stored_row_count: number
  charged: Money
  status: string | null
  error_msg: string | null
  created_at: string | null
  updated_at: string | null
}

export interface LazadaTransaction {
  id: number
  shop_name: string
  transaction_date: string | null
  transaction_type: string | null
  fee_name: string | null
  transaction_number: string | null
  details: string | null
  seller_sku: string | null
  lazada_sku: string | null
  amount: number | null
  vat_in_amount: number | null
  wht_amount: number | null
  wht_included_in_amount: string | null
  statement: string | null
  paid_status: string | null
  order_no: string | null
  order_item_no: string | null
  order_item_status: string | null
  shipping_provider: string | null
  shipping_speed: string | null
  shipment_type: string | null
  reference: string | null
  comment: string | null
  payment_ref_id: string | null
  short_code: string | null
  synced_at: string | null
  file_id: number | null
}

export interface LazadaTransactionWork extends LazadaTransaction {
  source: string | null
  transferred_at: string | null
  cust_code: string | null
  cust_billname: string | null
  docuno: string | null
  docudate: string | null
}

export interface LazadaSvcTransaction {
  id: number
  seller_key: string
  shop_name: string | null
  statement_id: string
  credit_transaction_time: string | null
  order_create_time: string | null
  business_type: string | null
  operation: string | null
  amount: Num
  currency: string | null
  program: string | null
  objective: string | null
  remarks: string | null
  order_number: string | null
  order_line_id: string | null
  promotion_id: string | null
  export_file_id: number | null
  created_at: string | null
  updated_at: string | null
}

export interface LazadaSvcSummary {
  by_operation: { operation: string | null; count: number; amount: Num }[]
  net: number
}

export interface LazadaSvcOptions {
  operations: string[]
  programs: string[]
  objectives: string[]
  business_types: string[]
}

export interface LazadaSvcExportFile {
  id: number
  seller_key: string
  shop_name: string | null
  seller_id: string | null
  date_from: string | null
  date_to: string | null
  lazada_task_id: number | null
  file_name: string | null
  lazada_filename: string | null
  file_size: number | null
  status: string | null
  row_count: number | null
  total_count: number | null
  error: string | null
  s3_bucket: string | null
  s3_key: string | null
  s3_url: string | null
  tx_count: number
  tx_amount: Num
  created_at: string | null
  parsed_at: string | null
}

export interface LazadaTransactionFile {
  id: number
  shop_name: string
  short_code: string | null
  seller_id: string | null
  start_date: string | null
  end_date: string | null
  file_name: string | null
  s3_bucket: string | null
  s3_key: string | null
  s3_url: string | null
  row_count: number | null
  total_amount: number | null
  file_size_bytes: number | null
  status: string | null
  created_at: string | null
}

export interface AuditLog {
  id: number
  user_id: number | null
  user_name: string
  action: string
  target_type: string
  target_id: number
  target_name: string
  payload: Record<string, unknown> | null
  ip_address: string | null
  created_at: string
}

export interface TikTokShop {
  id: number
  seller_id: string
  seller_name: string | null
  access_token: string | null
  refresh_token: string | null
  access_token_expires_at: string | null
  refresh_token_expires_at: string | null
  open_id: string | null
  granted_scopes: unknown | null
  shops_code: string | null
  shops_cipher: string | null
  created_at: string | null
  updated_at: string | null
}

export interface TikTokTransaction {
  id: number
  shop_name: string
  seller_id: string | null
  shops_code: string | null
  // A
  order_id: string | null
  // B
  transaction_type: string | null
  // C
  order_create_time: string | null
  // D
  order_paid_time: string | null
  // E
  currency: string | null
  // F
  total_payment_amount: number | null
  // G
  revenue_amount: number | null
  // H
  product_amount_after_seller_discount: number | null
  // I
  product_amount_before_discount: number | null
  // J
  seller_discount: number | null
  // K
  refund_after_seller_discount: number | null
  // L
  refund_before_seller_discount: number | null
  // M
  refund_seller_discount: number | null
  // N
  total_fee: number | null
  // O
  order_fee: number | null
  // P
  tiktok_commission: number | null
  // Q
  credit_card_installment: number | null
  // R
  seller_shipping_cost: number | null
  // S
  actual_shipping_fee: number | null
  // T
  platform_shipping_discount: number | null
  // U
  customer_shipping_fee: number | null
  // V
  return_shipping_fee: number | null
  // W
  shipping_refund: number | null
  // X
  shipping_subsidy: number | null
  // Y
  exchange_shipping_fee: number | null
  // Z
  replacement_shipping_fee: number | null
  // AA
  affiliate_commission: number | null
  // AB
  non_affiliate_commission_before_pit: number | null
  // AC
  affiliate_commission_pit: number | null
  // AD
  affiliate_partner_commission: number | null
  // AE
  affiliate_shop_ads_commission: number | null
  // AF
  affiliate_shop_ads_commission_before_pit: number | null
  // AG
  affiliate_shop_ads_commission_pit: number | null
  // AH
  affiliate_commission_deposit: number | null
  // AI
  affiliate_commission_refund: number | null
  // AJ
  affiliate_partner_shop_ads_commission: number | null
  // AK
  sfp_service_fee: number | null
  // AL
  bonus_refund_service_fee: number | null
  // AM
  live_coupon_service_fee: number | null
  // AN
  xtra_coupon_service_fee: number | null
  // AO
  eams_program_fee: number | null
  // AP
  flash_sale_service_fee: number | null
  // AQ
  paylater_fee: number | null
  // AR
  shop_growth_support_fee: number | null
  // AS
  infrastructure_fee: number | null
  // AT
  campaign_resource_fee: number | null
  // AU
  preorder_fee: number | null
  // AV
  gmv_max_coupon: number | null
  // AW
  gmv_max_coupon_sales_tax: number | null
  // AX
  gmv_max_ads_fee: number | null
  // AZ
  adjustment_amount: number | null
  // BA
  related_order_id: string | null
  // BB
  customer_payment: number | null
  // BC
  customer_refund: number | null
  // BD
  seller_joint_coupon: number | null
  // BE
  seller_joint_coupon_refund: number | null
  // BF
  platform_discount: number | null
  // BG
  platform_discount_refund: number | null
  // BH
  platform_joint_coupon: number | null
  // BI
  platform_joint_coupon_refund: number | null
  // BJ
  seller_shipping_discount: number | null
  // BK
  estimated_parcel_weight: number | null
  // BL
  charged_weight: number | null
  // BM
  product_details: string | null
  // BN
  customer_bank: string | null
  // BO
  statement_id: string | null
  // BP
  payment_id: string | null
  // BQ
  payment_status: string | null
  // BR
  payment_time: string | null
  // BS
  statement_time: string | null
  // BT
  net_sales_amount: number | null
  // BU
  fee_amount: number | null
  // BV
  settlement_amount: number | null
  // BW
  shipping_cost_amount: number | null
  file_id: number | null
}

export interface TikTokTransactionFile {
  id: number
  shop_name: string
  seller_id: string | null
  shops_code: string | null
  start_date: string | null
  end_date: string | null
  file_name: string | null
  s3_bucket: string | null
  s3_key: string | null
  s3_url: string | null
  row_count: number | null
  total_revenue: number | null
  total_fee: number | null
  total_settlement: number | null
  file_size_bytes: number | null
  report_mode: string | null
  status: string | null
  created_at: string | null
}

export interface TikTokOrderLine {
  id: number
  file_id: number | null
  shop_code: string
  shop_name: string | null
  order_id: string
  sku_id: string
  line_seq: number
  order_status: string | null
  order_substatus: string | null
  cancel_return_type: string | null
  seller_sku: string | null
  product_name: string | null
  variation: string | null
  quantity: number | null
  return_quantity: number | null
  unit_original_price: Num
  subtotal_before_discount: Num
  platform_discount: Num
  seller_discount: Num
  subtotal_after_discount: Num
  shipping_fee_after_discount: Num
  original_shipping_fee: Num
  shipping_fee_seller_discount: Num
  shipping_fee_platform_discount: Num
  payment_platform_discount: Num
  taxes: Num
  order_amount: Num
  order_refund_amount: Num
  created_time: string | null
  paid_time: string | null
  rts_time: string | null
  shipped_time: string | null
  delivered_time: string | null
  cancelled_time: string | null
  cancel_by: string | null
  cancel_reason: string | null
  fulfillment_type: string | null
  warehouse_name: string | null
  tracking_id: string | null
  delivery_option: string | null
  shipping_provider: string | null
  payment_method: string | null
  product_category: string | null
  package_id: string | null
  order_channel: string | null
  creator_handle: string | null
  updated_at: string | null
}

export interface TikTokOrderExportFile {
  id: number
  shop_code: string
  shop_name: string | null
  range_from: string | null
  range_to: string | null
  file_name: string | null
  file_size: number | null
  sha256: string | null
  order_count: number | null
  row_count: number | null
  s3_bucket: string | null
  s3_key: string | null
  s3_url: string | null
  created_at: string | null
  updated_at: string | null
}

export interface TikTokTaxInvoiceDocument {
  id: number
  file_id: number | null
  shop_code: string
  invoice_type: string | null
  document_no: string
  period_from: string | null
  period_to: string | null
  file_name: string | null
  file_size: number | null
  sha256: string | null
  s3_bucket: string | null
  s3_key: string | null
  s3_url: string | null
  created_at: string | null
  updated_at: string | null
}

export interface TikTokTaxInvoiceFile {
  id: number
  shop_code: string
  shop_name: string | null
  document_count: number
  invoice_type: string | null
  period_from: string | null
  period_to: string | null
  part_no: number | null
  file_name: string | null
  source_file_name: string | null
  file_size: number | null
  sha256: string | null
  s3_bucket: string | null
  s3_key: string | null
  s3_url: string | null
  created_at: string | null
  updated_at: string | null
}

export interface ShopeeShop {
  shop_id: string
  shop_name: string | null
  partner_id: string
  access_token: string | null
  refresh_token: string | null
  updated_at: string | null
  partner_key: string | null
  bank_id: number | null
  bank_account_name: string | null
  bank_account_number: string | null
  bank_name_th: string | null
  bank_name_en: string | null
}

export interface ShopeeTransaction {
  order_sn: string
  return_sn: string | null
  buyer_username: string | null
  order_date: string | null
  payment_method: string | null
  hot_listing: string | null
  payment_detail: string | null
  instalment_plan: string | null
  fee_pct: string | null
  payout_date: string | null
  original_price: number | null
  seller_discount: number | null
  refund_to_buyer: number | null
  shopee_discount: number | null
  seller_voucher: number | null
  seller_cojoint_voucher: number | null
  coins_cashback_seller: number | null
  coins_cashback_cojoint: number | null
  buyer_shipping_fee: number | null
  shopee_shipping_subsidy: number | null
  shopee_paid_shipping_on_behalf: number | null
  return_shipping_fee: number | null
  return_shipping_seller: number | null
  return_shipping_program: number | null
  ams_commission: number | null
  commission_fee: number | null
  service_fee: number | null
  platform_infra_fee: number | null
  free_shipping_program_fee: number | null
  transaction_fee: number | null
  tax: number | null
  ads_escrow_topup: number | null
  installation_fee_buyer: number | null
  installation_fee_actual: number | null
  trade_in_bonus: number | null
  total_payout: number | null
  voucher_code: string | null
  lost_compensation: number | null
  seller_shipping_promo: number | null
  shipping_provider: string | null
  carrier_name: string | null
  refund_to_buyer_return: number | null
  coins_used_return: number | null
  shopee_voucher_return: number | null
  credit_promo_return1: number | null
  credit_promo_return2: number | null
  shop_id: string | null
  shop_name: string | null
  file_id: number | null
  updated_at: string | null
}

export interface ShopeeTransactionFile {
  id: number
  shop_id: string
  shop_name: string | null
  payout_date: string | null
  s3_bucket: string | null
  s3_key: string | null
  s3_url: string | null
  row_count: number | null
  created_at: string | null
}

export interface ShopeeOrderItem {
  order_sn: string
  order_status: string | null
  create_time: string | null
  pay_time: string | null
  ship_by_date: string | null
  complete_time: string | null
  update_time: string | null
  shop_id: string | null
  shop_name: string | null
  buyer_username: string | null
  buyer_user_id: string | null
  payment_method: string | null
  shipping_option: string | null
  tracking_no: string | null
  item_id: string | null
  parent_sku: string | null
  item_name: string | null
  sku_ref: string
  variation_name: string
  original_price: number | null
  selling_price: number | null
  qty: number | null
  qty_returned: number | null
  qty_cancelled: number | null
  net_price: number | null
  shopee_discount: number | null
  seller_voucher: number | null
  commission_fee: number | null
  transaction_fee: number | null
  service_fee: number | null
  total_amount: number | null
  buyer_paid_price: number | null
  buyer_shipping_fee: number | null
  province: string | null
  district: string | null
  cancel_reason: string | null
  return_status: string | null
  range_from: string | null
  range_to: string | null
  updated_at: string | null
}

export interface ShopeeOrderFile {
  id: number
  shop_id: string | null
  shop_name: string | null
  range_from: string | null
  range_to: string | null
  s3_bucket: string | null
  s3_key: string | null
  s3_url: string | null
  row_count: number | null
  created_at: string | null
}

export interface ShopeeWalletTransaction {
  id: number
  shop_id: string | null
  shop_name: string | null
  range_from: string | null
  range_to: string | null
  transaction_id: string
  status: string | null
  wallet_type: string | null
  transaction_type: string | null
  transaction_tab_type: string | null
  money_flow: string | null
  amount: number | null
  current_balance: number | null
  transaction_fee: number | null
  create_time: string | null
  order_sn: string | null
  refund_sn: string | null
  withdrawal_id: string | null
  withdrawal_type: string | null
  description: string | null
  reason: string | null
  buyer_name: string | null
  buyer_username: string | null
  order_status: string | null
  pay_time: string | null
  complete_time: string | null
  shipping_method: string | null
  tracking_no: string | null
  net_price: number | null
  commission_fee: number | null
  order_transaction_fee: number | null
  buyer_paid_price: number | null
  actual_shipping_fee: number | null
  escrow_amount: number | null
  shopee_shipping_subsidy: number | null
  service_fee: number | null
  return_shipping_fee: number | null
  seller_voucher: number | null
  shopee_voucher: number | null
  shopee_discount: number | null
  created_at: string | null
}

export interface ShopeeWalletFile {
  id: number
  shop_id: string | null
  shop_name: string | null
  range_from: string | null
  range_to: string | null
  s3_bucket: string | null
  s3_key: string | null
  s3_url: string | null
  row_count: number | null
  created_at: string | null
}

export interface ShopeeWalletSyncLog {
  id: number
  shop_id: string | null
  shop_name: string | null
  range_from: string | null
  range_to: string | null
  file_id: number | null
  tx_count: number | null
  s3_bucket: string | null
  s3_key: string | null
  s3_url: string | null
  status: string | null
  message: string | null
  created_at: string | null
}

export interface ShopeeOrderSyncLog {
  id: number
  shop_id: string | null
  shop_name: string | null
  range_from: string | null
  range_to: string | null
  file_id: number | null
  order_count: number | null
  status: string | null
  message: string | null
  created_at: string | null
}

export interface ShopeeIncomeSyncLog {
  id: number
  shop_id: string | null
  shop_name: string | null
  payout_date: string | null
  file_id: number | null
  order_count: number | null
  status: string | null
  message: string | null
  created_at: string | null
}

export interface ShopeeEtaxFile {
  id: number
  shop_id: string | null
  shop_name: string | null
  range_from: string | null
  range_to: string | null
  file_name: string | null
  file_size: number | null
  pdf_count: number | null
  s3_bucket: string | null
  s3_key: string | null
  s3_url: string | null
  created_at: string | null
  updated_at: string | null
}

export interface ShopeeEtaxDocument {
  id: number
  file_id: number
  shop_id: string | null
  provider: string | null
  document_type: string | null
  document_no: string | null
  doc_date: string | null
  file_name: string | null
  file_size: number | null
  s3_bucket: string | null
  s3_key: string | null
  s3_url: string | null
  created_at: string | null
  updated_at: string | null
}

export interface ShopeeAdsBillingFile {
  id: number
  shop_id: string | null
  shop_name: string | null
  range_from: string | null
  range_to: string | null
  file_name: string | null
  file_size: number | null
  row_count: number | null
  s3_bucket: string | null
  s3_key: string | null
  s3_url: string | null
  created_at: string | null
  updated_at: string | null
}

export interface ShopeeAdsTransaction {
  id: number
  file_id: number
  shop_id: string | null
  txn_date: string | null
  txn_time: string | null
  txn_type: string | null
  amount: string | number
  remark: string | null
  created_at: string | null
  updated_at: string | null
}

export interface ShopeeAdsTransactionRow extends ShopeeAdsTransaction {
  shop_name: string | null
  file_name: string | null
  file_range_from: string | null
  file_range_to: string | null
}

export interface ThailandPostAcceptance {
  id: number
  source_file: string | null
  parent_file_id: number | null
  extracted_file_id: number | null
  import_batch_id: string | null
  imported_by: number | null
  imported_at: string | null
  office_code: string | null
  office_name: string | null
  print_datetime: string | null
  seq_no: number | null
  tr_number: string | null
  deposit_datetime: string | null
  barcode: string | null
  recipient_name: string | null
  destination: string | null
  destination_code: string | null
  destination_name: string | null
  weight_grams: number | null
  recipient_phone: string | null
  service_name: string | null
  service_fee: number | null
  cod_amount: number | null
  wallet_phone: string | null
  sender_name: string | null
  file_source_type: string | null
  message_id: string | null
  /** Date read from the file, set when the file's deposit date was edited (deposit_datetime then holds the new date) */
  deposit_datetime_original?: string | null
  parent_file?: LineGroupFileDepositEdit | null
}

// ── MT / CRC ──────────────────────────────────────────────────────────────────
// Postgres numeric columns arrive as strings

type Num = string | number | null

export interface CrcPaginatedResponse<T, K extends string> extends PaginatedResponse<T> {
  totals: Record<K, Num>
}

export interface CrcPriceCompensateFile {
  id: number
  run_id: string | null
  start_date: string | null
  end_date: string | null
  file_name: string | null
  file_size: number | null
  row_count: number | null
  downloaded_at: string | null
}

export interface CrcPriceCompensate {
  id: number
  file_id: number
  promotion_no: string | null
  promotion_name: string | null
  promotion_type: string | null
  promotion_type_name: string | null
  promotion_start_date: string | null
  promotion_end_date: string | null
  supplier_code: string | null
  supplier_name: string | null
  sub_dept: string | null
  sub_dept_name: string | null
  brand: string | null
  store_code: string | null
  store_name: string | null
  sku: string | null
  product_name: string | null
  ticket_pos: string | null
  sales_date: string | null
  cps_qty: Num
  cps_amount_per_qty: Num
  cps_amount: Num
}

export interface CrcRemittanceFile {
  id: number
  run_id: string | null
  file_name: string | null
  file_size: number | null
  cheque_count: number | null
  row_count: number | null
  downloaded_at: string | null
}

export interface CrcRemittance {
  id: number
  file_id: number
  rnum: string | null
  rdate: string | null
  cheque_date: string | null
  cheque_number: string | null
  bank_account_number: string | null
  bank_account_name: string | null
  bank_name: string | null
  invoice_number: string | null
  amount: Num
  discount_taken: Num
  amount_due: Num
  invoice_date: string | null
  grt_number: string | null
  description: string | null
  grand_total: Num
  branch_name: string | null
}

export interface CrcSummaryReportFile {
  id: number
  run_id: string | null
  report_type: 'MONTHLY' | 'DAILY' | string | null
  report_month: string | null
  report_date: string | null
  last_update: string | null
  vendor: string | null
  file_name: string | null
  file_size: number | null
  row_count: number | null
  downloaded_at: string | null
}

export interface CrcSummaryReport {
  id: number
  file_id: number
  report_month?: string | null
  report_date?: string | null
  store_code: string | null
  store_name: string | null
  cat: string | null
  sub_cat: string | null
  brand: string | null
  sku: string | null
  barcode: string | null
  description: string | null
  product_type: string | null
  sales_amount: Num
  sales_qty: Num
  stock_on_hand: Num
  stock_on_order: Num
  last_sold_date: string | null
  last_receive_date: string | null
}

// ── MT / HP-MH ────────────────────────────────────────────────────────────────

export interface HpmhCorrespondenceFile {
  id: number
  run_id: string | null
  vendor_no: string | null
  file_name: string | null
  file_size: number | null
  row_count: number | null
  downloaded_at: string | null
}

export type HpmhAttachmentType = 'COUPON' | 'LEAFLET' | 'PDF'

export interface HpmhCorrespondence {
  id: number
  vendor_no: string
  content_item_id: string
  content_id: string | null
  content_name: string | null
  subject: string | null
  main_detail: string | null
  effective_date_from: string | null
  effective_date_to: string | null
  new_date_from: string | null
  new_date_to: string | null
  attachment: string | null
  has_attachment: boolean | null
  first_seen_at: string | null
  last_seen_at: string | null
  attachment_id: number | null
  attachment_status: string | null
  attachment_type: HpmhAttachmentType | string | null
  parse_status: string | null
  parsed_rows: number | null
  attachment_size: number | null
}

export interface HpmhCoupon {
  id: number
  vendor_no: string
  content_item_id: string
  subject: string | null
  row_no: number | null
  promotion_group: string | null
  promotion_code: string | null
  promotion_name: string | null
  vd: string | null
  vendor_code_name: string | null
  ar_no: string | null
  mch: string | null
  sale_date: string | null
  store_code: string | null
  ticket: string | null
  article_no: string | null
  article_name: string | null
  qty: Num
  net_price: Num
  coupon_amount: Num
  coupon_count: Num
  invoice_no: string | null
}

export interface HpmhLeaflet {
  id: number
  vendor_no: string
  content_item_id: string
  subject: string | null
  row_no: number | null
  vendor_code: string | null
  invoice_no: string | null
  billing_date: string | null
  store_code: string | null
  store_name: string | null
  channel_code: string | null
  channel_name: string | null
  sales_channel: string | null
  ticket_no: string | null
  sales_document: string | null
  article_no: string | null
  article_name: string | null
  mch3: string | null
  vendor_name: string | null
  brand: string | null
  discount_reason_code: string | null
  discount_reason: string | null
  qty_unit: string | null
  billing_qty: Num
  billing_amount: Num
  billing_amount_before_discount: Num
  discount_pct: Num
  discount_total: Num
  leaflet_disc: Num
  leaflet_disc_vat: Num
  remark: string | null
}

// ── MT — HP-MH Vendor 501447: PAS / Receipt ──────────────────────────────────

export interface HpmhPasFile {
  id: number
  run_id: string | null
  vendor_no: string | null
  period: string | null
  file_name: string | null
  file_size: number | null
  row_count: number | null
  total_qty: Num
  total_sales_amount: Num
  report_updated_at: string | null
  downloaded_at: string | null
}

export interface HpmhPas {
  id: number
  file_id: number
  vendor_no: string | null
  period: string | null
  row_no: number | null
  sales_office: string | null
  article_no: string | null
  article_desc: string | null
  billing_doc: string | null
  delivery_number: string | null
  physical_del_date: string | null
  qty: Num
  uom: string | null
  normal_price: Num
  prom_price: Num
  sales_amount: Num
  cost_of_info: Num
  normal_cost_per_unit: Num
  normal_cost: Num
  cost_amount: Num
  vat: Num
  vendor_absorb_promo_discount: Num
  vendor_leaflet: Num
  acc_doc_or_po_no: string | null
  net_paid: Num
  gp_pct: Num
  net_gp_pct: Num
  noted_no: string | null
  cogs_inc: string | null
  clearing_doc: string | null
  vendor_invoice_no: string | null
  supply_site: string | null
  shippoint: string | null
  distribution_channel: string | null
}

export interface HpmhReceiptFile {
  id: number
  run_id: string | null
  vendor_no: string | null
  fiscal_year: number | null
  file_name: string | null
  source_file_name: string | null
  file_size: number | null
  row_count: number | null
  downloaded_at: string | null
  /** newest file of its fiscal year */
  is_latest: boolean
  /** excel rows that have a downloaded receipt PDF */
  pdf_count: number
}

/** receipt_excel_row + its matching receipt_document (doc_* columns, null when no PDF yet) */
export interface HpmhReceiptRow {
  id: number
  file_id: number
  vendor_no: string | null
  fiscal_year: number | null
  row_no: number | null
  payment_doc: string | null
  payment_date: string | null
  have_email: string | null
  company: string | null
  vendor_print_at: string | null
  created_at: string | null
  doc_id: number | null
  doc_doc_no: string | null
  doc_posting_date: string | null
  doc_doc_type: string | null
  doc_comp_code: string | null
  doc_customer_no: string | null
  doc_email: string | null
  doc_sap_path: string | null
  doc_vendor_print_at: string | null
  doc_status: string | null
  doc_file_name: string | null
  doc_source_file_name: string | null
  doc_file_size: number | null
  doc_error: string | null
  doc_downloaded_at: string | null
  doc_updated_at: string | null
}

// ── MT — HP-MH Vendor 3263: Compensate (file → compensate → document → sale item) ──

export interface HpmhCompensateFile {
  id: number
  run_id: string | null
  vendor_no: string | null
  com_type: string | null
  file_name: string | null
  source_file_name: string | null
  file_size: number | null
  row_count: number | null
  downloaded_at: string | null
  /** compensate rows currently pointing at this file (rows move to the newest file on re-download) */
  compensate_count: number
}

export interface HpmhCompensate {
  id: number
  file_id: number
  vendor_no: string | null
  com_type: string | null
  com_id: string | null
  start_date: string | null
  end_date: string | null
  reference: string | null
  reason: string | null
  acc_doc_year: string | null
  total_amount: Num
  status: string | null
  com_group_no: string | null
  promotion_date: string | null
  updated_at: string | null
  doc_id: number | null
  doc_status: string | null
  doc_row_count: number | null
}

export interface HpmhCompensateDocument {
  id: number
  run_id: string | null
  vendor_no: string | null
  com_id: string | null
  status: string | null
  total_amount: Num
  row_count: number | null
  file_name: string | null
  source_file_name: string | null
  file_size: number | null
  error: string | null
  downloaded_at: string | null
  updated_at: string | null
}

export interface HpmhCompensateSaleItem {
  id: number
  document_id: number
  vendor_no: string | null
  com_id: string | null
  row_no: number | null
  article: string | null
  article_desc: string | null
  store: string | null
  billing_date: string | null
  billing_no: string | null
  billing_item: string | null
  billing_qty: Num
  compensate_amt_per_unit: Num
  total_compensate_amt: Num
  return_compensate_amt: Num
  return_document: string | null
}

/** Line items read out of a receipt PDF (pdfplumber) */
export interface HpmhReceiptExtractItem {
  kind: 'invoice' | 'credit_note'
  no: number
  invoice_no: string | null
  ref_type: string
  ref_no: string
  /** negative for credit notes */
  amount: number
  page: number
}

export interface HpmhReceiptExtract {
  document_id: number
  file_name: string | null
  doc_type: string | null
  doc_no: string | null
  doc_date: string | null
  pages: number
  items: HpmhReceiptExtractItem[]
  items_count: number
  invoice_count: number
  invoice_sum: number
  credit_note_count: number
  credit_note_sum: number
  items_sum: number
  withholding_rate: number | null
  withholding_tax: number | null
  total: number | null
  warnings: string[]
  extracted_at: string
}

// ── MT — HP-MH Vendor 3263: Sales Export ─────────────────────────────────────

export interface HpmhSalesExportFile {
  id: number
  run_id: string | null
  vendor_no: string | null
  date_from: string | null
  date_to: string | null
  file_name: string | null
  source_file_name: string | null
  csv_file_name: string | null
  csv_count: number | null
  file_size: number | null
  row_count: number | null
  total_qty: Num
  total_value: Num
  downloaded_at: string | null
  /** rows currently owned by this file (a re-download replaces the period's rows) */
  sales_count: number
}

export interface HpmhSalesExport {
  id: number
  file_id: number
  vendor_no: string | null
  period_type: string | null
  period_date: string | null
  site_no: string | null
  site_name: string | null
  item_no: number | null
  mch3: string | null
  mch2_desc: string | null
  mch1_desc: string | null
  art_no: string | null
  art_desc: string | null
  art_ean: string | null
  vd_art_no: string | null
  vd_art_desc: string | null
  qty: Num
  value: Num
  cr_date: string | null
  csv_file_name: string | null
}

// ── MT — shared scraper run log (audit_log in hpmh_rtv / hpmh_stock / DH) ────

export interface MtAuditLog {
  id: number
  run_id: string | null
  topic: string | null
  step: string | null
  status: string | null
  message: string | null
  error_detail: string | null
  metadata: string | Record<string, unknown> | null
  started_at: string | null
  finished_at: string | null
  duration_ms: number | null
}

// ── MT — HP-MH RTV: Return Slip ──────────────────────────────────────────────

export interface HpmhRtvReturnSlip {
  id: number
  vendor_no: string | null
  article_doc_no: string | null
  site: string | null
  site_code: string | null
  movement_type: string | null
  gr_date: string | null
  quantity: Num
  amount: Num
  created_by: string | null
  read_time: string | null
  file_id: number | null
  updated_at: string | null
  /** return_slip_document (PDF) matched by article_doc_no + fiscal year */
  doc_id: number | null
  doc_file_name: string | null
  doc_file_size: number | null
  /** return_slip_extract (PDF data in the DB); null = not processed yet */
  extract_status: HpmhRtvExtractStatus | null
  extract_total: Num
  extract_total_qty: Num
  /** PDF replaced / extractor updated since — will be re-read */
  extract_stale: boolean | null
  /** PDF totals differ from this Excel row */
  extract_mismatch: boolean | null
}

export type HpmhRtvExtractStatus = 'ok' | 'warning' | 'error'

/** GET /hpmh-rtv/extract-status */
export interface HpmhRtvExtractProgress {
  documents: number
  extracted: number
  pending: number
  ok: number
  warning: number
  error: number
  version: string
}

/** POST /hpmh-rtv/extract-pending */
export interface HpmhRtvExtractBatch {
  processed: number
  ok: number
  warning: number
  error: number
  remaining: number
}

export interface HpmhRtvReturnSlipExtractItem {
  item: number
  vd_part: string | null
  article: string
  batch: string | null
  /** AC/CO/PO, e.g. "4311924202/10" */
  po: string
  mvt: string
  s: string | null
  reference: string | null
  unit: string
  qty: number
  /** quantity in the base unit, printed under the qty ("12EA" for 1 BOX) */
  base_qty?: number | null
  base_unit?: string | null
  price: number
  amount: number
  /** Thai repaired with OCR */
  description: string | null
  /** as printed in the PDF text layer (before the OCR repair) */
  description_pdf?: string | null
  /** 1st "***" line — the reason for the return */
  return_reason?: string | null
  /** slip this line reverses ("REV5029746978" in a remark) */
  reversed_doc_no?: string | null
  /** all "***" lines (1st = reason); national ID numbers masked */
  remarks: string[]
  page: number
}

/** Read out of the return slip PDF (scripts/pdf/extract_hpmh_return_slip.py), stored in hpmh_rtv.return_slip_extract */
export interface HpmhRtvReturnSlipExtract {
  document_id: number
  file_name: string | null
  status: HpmhRtvExtractStatus
  error: string | null
  article_doc_no: string | null
  fiscal_year: number | null
  site_code: string | null
  site: string | null
  storage_location: string | null
  vendor_no: string | null
  /** yyyy-mm-dd */
  doc_date: string | null
  doc_time: string | null
  delivery_note: string | null
  buyer: string | null
  buyer_code?: string | null
  buyer_name?: string | null
  created_by: string | null
  site_tel?: string | null
  site_tel2?: string | null
  vendor_name?: string | null
  vendor_address?: string | null
  vendor_contact?: string | null
  vendor_tel?: string | null
  po_text: string | null
  gr_text: string | null
  pages: number
  extractor_version?: string
  items: HpmhRtvReturnSlipExtractItem[]
  items_count: number
  qty_sum: number
  items_sum: number
  total_qty: number | null
  total_bu: number | null
  total: number | null
  warnings: string[]
  /** Thai description/remark repair with OpenThai OCR; error = why it was skipped (PDF text kept) */
  ocr?: { used: boolean; lines: number; ms: number; error: string | null }
  extracted_at: string
}

/** GET /hpmh-rtv/return-items — one product line read out of a return slip PDF */
export interface HpmhRtvReturnItem {
  id: number
  item_no: number
  vd_part: string | null
  article: string | null
  batch: string | null
  po_no: string | null
  po_item: string | null
  mvt: string | null
  unit: string | null
  qty: Num
  base_qty: Num
  base_unit: string | null
  price: Num
  amount: Num
  description: string | null
  description_pdf: string | null
  return_reason: string | null
  reversed_doc_no: string | null
  /** JSON array (jsonb as text) of the "***" lines; national IDs masked */
  remarks: string | null
  page: number | null
  document_id: number
  article_doc_no: string | null
  fiscal_year: number | null
  doc_date: string | null
  site_code: string | null
  site: string | null
  buyer_code: string | null
  buyer_name: string | null
  gr_text: string | null
  extract_status: HpmhRtvExtractStatus
}

export type HpmhRtvReturnItemGroup = 'article' | 'reason' | 'site' | 'buyer' | 'month'

export interface HpmhRtvReturnItemSummaryRow {
  key: string | null
  label: string | null
  /** VD Part# when grouped by article */
  extra: string | null
  docs: number
  lines: number
  /** net: reversals (MVT 162/123) count negative */
  qty: Num
  amount: Num
  /** amount on reversal lines (MVT 162/123) */
  cancelled_amount: Num
}

export interface HpmhRtvReturnItemSummary {
  group: HpmhRtvReturnItemGroup
  rows: HpmhRtvReturnItemSummaryRow[]
  totals: { docs: number; lines: number; qty: number; amount: number }
}

export interface HpmhRtvFile {
  id: number
  run_id: string | null
  vendor_no: string | null
  file_kind: 'EXCEL' | 'ZIP' | string | null
  gr_date_from: string | null
  gr_date_to: string | null
  file_name: string | null
  source_file_name: string | null
  file_size: number | null
  row_count: number | null
  created_at: string | null
  slip_count: number
  pdf_count: number
}

// ── MT — HP-MH Stock: Inventory Export ───────────────────────────────────────

export interface HpmhStockInventory {
  id: number
  file_id: number
  csv_id: number | null
  vendor_no: string | null
  period_type: string | null
  stock_date: string | null
  mch3: string | null
  mch2_desc: string | null
  mch1_desc: string | null
  art_no: string | null
  art_desc: string | null
  art_ean: string | null
  vd_art_no: string | null
  vd_art_desc: string | null
  site_no: string | null
  site_name: string | null
  onhand_qty: Num
  onhand_value: Num
  stock_ur_qty: Num
  stock_ur_value: Num
  rtv_qty: Num
  rtv_value: Num
  show_vd_qty: Num
  show_vd_value: Num
  show_hp_qty: Num
  show_hp_value: Num
  unit: string | null
  last_receive_date: string | null
  last_billing_date: string | null
  non_move_day: number | null
  non_move_type: string | null
  min_target_stock: Num
  avg_sale_qty_8w: Num
  avg_sale_amt_8w: Num
  coverage_day: Num
  info_code: string | null
  stock_available_qty: Num
  stock_available_value: Num
}

export interface HpmhStockFile {
  id: number
  run_id: string | null
  vendor_no: string | null
  stock_date: string | null
  file_name: string | null
  source_file_name: string | null
  csv_count: number | null
  file_size: number | null
  row_count: number | null
  total_onhand_qty: Num
  total_onhand_value: Num
  downloaded_at: string | null
}

export interface HpmhStockCsv {
  id: number
  file_id: number
  entry_name: string | null
  csv_file_name: string | null
  file_size: number | null
  stock_date: string | null
  row_count: number | null
  total_onhand_qty: Num
  total_onhand_value: Num
  created_at: string | null
}

// ── MT — DH: Sales Report ────────────────────────────────────────────────────

export interface DhSalesReport {
  id: number
  file_id: number
  vendor_no: string | null
  report_date: string | null
  article_no: string | null
  article_name: string | null
  branch_name: string | null
  qty: Num
}

export interface DhSalesReportBranch {
  id: number
  file_id: number
  vendor_no: string | null
  report_date: string | null
  branch_name: string | null
  qty: Num
  sales_value: Num
}

export interface DhSalesReportFile {
  id: number
  run_id: string | null
  vendor_no: string | null
  report_date: string | null
  file_name: string | null
  source_file_name: string | null
  file_size: number | null
  product_count: number | null
  row_count: number | null
  total_qty: Num
  total_value: Num
  downloaded_at: string | null
}

// ── Other — ติดตามงาน PC (EDI / LINE) ──
export interface LineOrderMessage {
  id: number
  message_id: string | null
  group_id: string | null
  group_name: string | null
  user_id: string | null
  display_name: string | null
  order_date: string | null
  order_date_iso: string | null
  order_seq: number | null
  branch_code: string | null
  sku: string | null
  quantity: string | number | null
  amount: string | number | null
  raw_text: string | null
  parsed_at: string | null
}

export interface LineMessage {
  id: number
  message_id: string | null
  group_id: string | null
  group_name: string | null
  user_id: string | null
  display_name: string | null
  message_type: string | null
  message_text: string | null
  sent_at: string | null
  received_at: string | null
}

// ── Other → PC SHOP PK (n8n_database.pc_shop_pk) ──
export type LineSourceType = 'group' | 'room' | 'user'

export interface PcShopPkOrderMessage {
  id: number
  message_id: string
  source_type: LineSourceType | null
  group_id: string | null
  group_name: string | null
  user_id: string | null
  display_name: string | null
  order_date: string | null
  order_seq: number
  sku: string
  quantity: string | number
  price: string | number
  line_total: string | number | null
  branch_code: string | null
  note: string | null
  extra: string | Record<string, string> | null
  pattern_id: number | null
  pattern_name: string | null
  raw_line: string | null
  raw_text: string | null
  parsed_at: string | null
}

export interface PcShopPkDashboardMetrics {
  orders: number
  quantity: number
  amount: number
}

export interface PcShopPkDashboard {
  summary: PcShopPkDashboardMetrics & {
    lines: number
    shops: number
    skus: number
    first_date: string | null
    last_date: string | null
  }
  daily: (PcShopPkDashboardMetrics & { date: string })[]
  top_shops: (PcShopPkDashboardMetrics & { key: string; label: string; customer_code: string | null })[]
  top_skus: (PcShopPkDashboardMetrics & { sku: string })[]
}

export type PcShopPkPatternMode = 'template' | 'regex'

export interface PcShopPkPattern {
  id: number
  name: string
  mode: PcShopPkPatternMode
  template: string | null
  regex: string
  fields: string[]
  prefix: string | null
  group_ids: string[]
  defaults: { qty?: string; price?: string } | []
  priority: number
  is_active: boolean
  note: string | null
  created_by: string | null
  updated_by: string | null
  created_at: string | null
  updated_at: string | null
  order_count: number
  last_matched_at: string | null
}

export interface PcShopPkParseRow {
  line_no: number
  order_seq: number | null
  matched: boolean
  looks_like_order: boolean
  pattern_id: number | null
  pattern_name: string | null
  sku: string | null
  quantity: string | null
  price: string | null
  branch_code: string | null
  order_date: string | null
  note: string | null
  extra: Record<string, string> | null
  raw_line: string
}

export interface PcShopPkUnmatchedMessage {
  id: number
  message_id: string
  source_type: LineSourceType | null
  group_id: string | null
  group_name: string | null
  user_id: string | null
  display_name: string | null
  message_text: string | null
  sent_at: string | null
  looks_like_order: boolean
}

export type PcShopPkCustomerStatus = 'active' | 'inactive' | 'suspended'

export interface PcShopPkCustomer {
  id: number
  customer_code: string
  customer_name: string
  customer_status: PcShopPkCustomerStatus
  customer_type: string | null
  group_id: string | null
  group_name: string | null
  last_message_at: string | null
  note: string | null
  created_at: string
  updated_at: string
}

export interface PcShopPkCustomerOptions {
  groups: { group_id: string; group_name: string | null; customer_id: number | null; customer_code: string | null }[]
  types: string[]
}

export interface PcShopPkMessage extends LineMessage {
  source_type: LineSourceType | null
}

export interface LineUser {
  id: number
  user_id: string
  display_name: string | null
  picture_url: string | null
  can_use_bot: boolean | null
  last_synced_at: string | null
}

export interface LineGroup {
  id: number
  group_id: string
  group_name: string | null
  is_active: boolean | null
  joined_at: string | null
  last_message_at: string | null
}

export interface LineChannel {
  id: number
  channel_name: string | null
  channel_id: string | null
  created_at: string | null
  updated_at: string | null
  has_secret: boolean
  has_access_token: boolean
}

// ── Other — ติดตามงาน PC — VRM (HomePro) ──
export interface VrmBatch {
  id: number
  source: string | null
  vendor_no: string | null
  period_type: string | null
  date_from: string | null
  date_to: string | null
  file_name: string | null
  file_sha256: string | null
  exported_at: string | null
  row_count: number | null
  live_rows: number
  status: string | null
  error_message: string | null
  created_at: string | null
  finished_at: string | null
  s3_key: string | null
  file_url: string | null
}

export interface VrmOptions {
  sites: { site_no: string; site_name: string | null }[]
  articles: { art_no: string; art_desc: string | null; vd_art_desc: string | null }[]
  sale_types: { code: string; description: string | null }[]
  latest_batch: Pick<VrmBatch, 'id' | 'date_from' | 'date_to' | 'exported_at' | 'row_count' | 'file_name'> | null
}

export interface VrmPivotSite {
  site_no: string
  site_name: string | null
  qty: number
  value: number
  days: { period_date: string; qty: number | string; value: number | string }[]
}

export interface VrmPivotResponse {
  date_from: string
  date_to: string
  sites: VrmPivotSite[]
  total: { qty: number; value: number }
}

export interface VrmExportResponse {
  date_from: string
  date_to: string
  raw_columns: string[]
  raw: (string | number | null)[][]
  line_orders: {
    parsed_at: string | null
    order_date_iso: string | null
    branch_code: string | null
    sku: string | null
    quantity: number | string | null
    amount: number | string | null
    group_name: string | null
    display_name: string | null
    raw_text: string | null
  }[]
}
