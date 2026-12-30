<?php

namespace Database\Seeders;

use App\Models\Permission;
use Illuminate\Database\Seeder;

class PermissionSeeder extends Seeder
{
    public function run(): void
    {
        $modules = [
            'users'         => ['view', 'create', 'edit', 'delete', 'export'],
            'roles'         => ['view', 'create', 'edit', 'delete'],
            'permissions'   => ['view', 'create', 'edit', 'delete'],
            'finance'       => ['view', 'create', 'edit', 'delete', 'export', 'approve'],
            'reports'       => ['view', 'export'],
            'settings'      => ['view', 'edit'],
            'audit_logs'    => ['view', 'export'],
            'dashboard'     => ['view'],
            'account-types' => ['view', 'create', 'edit', 'delete'],
            'sessions'      => ['view', 'delete'],
            'shipments'     => ['view'],
            'line-files'    => ['view', 'create', 'edit', 'delete'],
            'line-media'    => ['view', 'import', 'delete'],
            'thaipost'      => ['view'],
            'iscode'        => ['view'],
            'line-so'       => ['view'],
            'special-zones' => ['view', 'create', 'edit', 'delete'],
            'ems-rates'     => ['view', 'create', 'edit', 'delete'],
            'domestic-letter-rates' => ['view', 'create', 'edit', 'delete'],

            // === E-Commerce — Lazada ===
            'lazada-shops'             => ['view', 'create', 'edit', 'delete'],
            'lazada-sessions'          => ['view', 'create', 'edit', 'delete'],
            'lazada-transactions'      => ['view'],
            'lazada-transactions-work' => ['view', 'edit'],
            'lazada-files'             => ['view'],
            'lazada-promotion'         => ['view'],
            'lazada-promotion-files'   => ['view'],
            'lazada-invoices'          => ['view'],
            'lazada-orders'            => ['view'],   // รายงานคำสั่งซื้อ (n8n: Lazada Export Orders (Cookies))
            'lazada-ads'               => ['view'],   // รายการ Ads (n8n: Lazada Ads Transactions (Cookies))

            // === E-Commerce — TikTok ===
            'tiktok-shops'        => ['view', 'create', 'edit', 'delete'],
            'tiktok-transactions' => ['view'],
            'tiktok-files'        => ['view'],
            'tiktok-orders'       => ['view'],
            'tiktok-order-files'  => ['view'],
            'tiktok-tax-invoices' => ['view'],

            // === E-Commerce — Shopee ===
            'shopee-shops'               => ['view', 'create', 'edit', 'delete'],
            'shopee-sessions'            => ['view', 'create', 'edit', 'delete'],
            'shopee-transactions'        => ['view'],
            'shopee-files'               => ['view'],
            'shopee-orders'              => ['view'],
            'shopee-order-files'         => ['view'],
            'shopee-wallet-transactions' => ['view'],
            'shopee-wallet-files'        => ['view'],
            'shopee-etax'                => ['view'],
            'shopee-ads'                 => ['view'],
            'shopee-sync-logs'           => ['view'],

            // === MT — CRC ===
            'crc-price-compensate' => ['view'],
            'crc-remittance'       => ['view'],
            'crc-summary-report'   => ['view'],
            'crc-audit-logs'       => ['view'],

            // === MT — HP-MH ===
            'hpmh-correspondence' => ['view'],
            'hpmh-coupons'        => ['view'],
            'hpmh-leaflets'       => ['view'],
            'hpmh-compensate'     => ['view'],
            'hpmh-sales-export'   => ['view'],
            'hpmh-audit-logs'     => ['view'],

            // === MT — HP-MH RTV / HP-MH Stock / DH ===
            'hpmh-rtv-return-slips' => ['view', 'edit'],   // edit = ประมวลผล PDF ใบคืนสินค้าเข้า DB
            'hpmh-rtv-return-items' => ['view'],           // รายการสินค้าที่คืน (อ่านจาก PDF)
            'hpmh-stock-inventory'  => ['view'],
            'dh-sales-report'       => ['view'],
            'hpmh-pas'            => ['view'],
            'hpmh-receipts'       => ['view'],

            // === Other — ติดตามงาน PC (EDI / LINE / VRM) ===
            'pc-line-orders'      => ['view'],
            'pc-line-messages'    => ['view'],
            'pc-line-settings'    => ['view'],   // ผู้ใช้ / กลุ่ม / LINE Channel
            'pc-vrm-sales'        => ['view'],   // Pivot + Export
            'pc-vrm-batches'      => ['view'],

            // === Other — PC SHOP PK (LINE bot, n8n_database.pc_shop_pk) ===
            'pc-shop-pk-dashboard' => ['view'],   // Dashboard รายการคำสั่งซื้อ
            'pc-shop-pk-orders'   => ['view'],
            'pc-shop-pk-messages' => ['view'],
            'pc-shop-pk-settings' => ['view'],   // ผู้ใช้ / กลุ่ม / LINE Channel
            'pc-shop-pk-customers' => ['view', 'edit'],   // มาสเตอร์ลูกค้า (ผูกกับกลุ่ม LINE)
            'pc-shop-pk-patterns' => ['view', 'edit'],   // รูปแบบข้อความ + ข้อความที่จับไม่ได้ (edit = แก้รูปแบบ / ประมวลผลย้อนหลัง)
        ];

        $labelMap = [
            'view'    => 'View',
            'create'  => 'Create',
            'edit'    => 'Edit',
            'delete'  => 'Delete',
            'export'  => 'Export',
            'approve' => 'Approve',
            'import'  => 'Import',
        ];

        foreach ($modules as $module => $actions) {
            foreach ($actions as $action) {
                $moduleLabel = ucwords(str_replace(['_', '-'], ' ', $module));
                Permission::firstOrCreate(
                    ['slug' => "{$module}.{$action}"],
                    [
                        'name'        => "{$labelMap[$action]} {$moduleLabel}",
                        'description' => "Can {$action} {$moduleLabel}",
                        'module'      => $module,
                        'action'      => $action,
                        'is_active'   => true,
                    ]
                );
            }
        }
    }
}
