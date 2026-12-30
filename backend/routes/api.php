<?php

use App\Http\Controllers\Api\AuditLogController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\DomesticLetterRateController;
use App\Http\Controllers\Api\EmsRateController;
use App\Http\Controllers\Api\LazadaInvoiceController;
use App\Http\Controllers\Api\LazadaSessionController;
use App\Http\Controllers\Api\LazadaSessionLogController;
use App\Http\Controllers\Api\LazadaShopController;
use App\Http\Controllers\Api\LazadaSvcController;
use App\Http\Controllers\Api\LazadaTransactionController;
use App\Http\Controllers\Api\LazadaTransactionFileController;
use App\Http\Controllers\Api\LazadaOrderController;
use App\Http\Controllers\Api\LazadaAdsController;
use App\Http\Controllers\Api\LazadaTransactionWorkController;
use App\Http\Controllers\Api\MasterBankController;
use App\Http\Controllers\Api\LineGroupExtractedFileController;
use App\Http\Controllers\Api\LineGroupFileController;
use App\Http\Controllers\Api\LineGroupMediaController;
use App\Http\Controllers\Api\LineSoController;
use App\Http\Controllers\Api\PermissionController;
use App\Http\Controllers\Api\PostoneAccountTypeController;
use App\Http\Controllers\Api\PostoneExportFileController;
use App\Http\Controllers\Api\PostoneSessionController;
use App\Http\Controllers\Api\PostoneShipmentController;
use App\Http\Controllers\Api\RoleController;
use App\Http\Controllers\Api\ShipmentAcceptanceController;
use App\Http\Controllers\Api\ShopeeAdsController;
use App\Http\Controllers\Api\ShopeeEtaxController;
use App\Http\Controllers\Api\CrcController;
use App\Http\Controllers\Api\DhController;
use App\Http\Controllers\Api\HpmhController;
use App\Http\Controllers\Api\HpmhRtvController;
use App\Http\Controllers\Api\HpmhRtvReturnItemController;
use App\Http\Controllers\Api\HpmhStockController;
use App\Http\Controllers\Api\ShopeeIncomeSyncLogController;
use App\Http\Controllers\Api\ShopeeOrderFileController;
use App\Http\Controllers\Api\ShopeeOrderItemController;
use App\Http\Controllers\Api\ShopeeOrderSyncLogController;
use App\Http\Controllers\Api\ShopeeSessionController;
use App\Http\Controllers\Api\ShopeeSessionLogController;
use App\Http\Controllers\Api\ShopeeShopController;
use App\Http\Controllers\Api\ShopeeTransactionController;
use App\Http\Controllers\Api\ShopeeTransactionFileController;
use App\Http\Controllers\Api\ShopeeWalletFileController;
use App\Http\Controllers\Api\ShopeeWalletSyncLogController;
use App\Http\Controllers\Api\ShopeeWalletTransactionController;
use App\Http\Controllers\Api\SoHeadController;
use App\Http\Controllers\Api\SoDocumentController;
use App\Http\Controllers\Api\LineSoReplicationController;
use App\Http\Controllers\Api\PcShopPkController;
use App\Http\Controllers\Api\PcTrackingController;
use App\Http\Controllers\Api\VrmController;
use App\Http\Controllers\Api\SpecialPostalZoneController;
use App\Http\Controllers\Api\ThailandPostAcceptanceController;
use App\Http\Controllers\Api\ThaipostImportController;
use App\Http\Controllers\Api\TikTokOrderController;
use App\Http\Controllers\Api\TikTokShopController;
use App\Http\Controllers\Api\TikTokTaxInvoiceController;
use App\Http\Controllers\Api\TikTokTransactionController;
use App\Http\Controllers\Api\TikTokTransactionFileController;
use App\Http\Controllers\Api\UserController;
use App\Http\Controllers\Api\UserPreferenceController;
use Illuminate\Support\Facades\Route;

// Public
Route::prefix('auth')->group(function () {
    Route::post('/login', [AuthController::class, 'login']);
});

// Protected
Route::middleware('auth:sanctum')->group(function () {
    Route::prefix('auth')->group(function () {
        Route::get('/me', [AuthController::class, 'me']);
        Route::post('/logout', [AuthController::class, 'logout']);
        Route::post('/logout-all', [AuthController::class, 'logoutAll']);
    });

    // Roles — requires roles.view or higher
    Route::middleware('permission:roles.view')->group(function () {
        Route::get('/roles', [RoleController::class, 'index']);
        Route::get('/roles/{role}', [RoleController::class, 'show']);
    });
    Route::middleware('permission:roles.create')->post('/roles', [RoleController::class, 'store']);
    Route::middleware('permission:roles.edit')->group(function () {
        Route::put('/roles/{role}', [RoleController::class, 'update']);
        Route::post('/roles/{role}/permissions', [RoleController::class, 'syncPermissions']);
    });
    Route::middleware('permission:roles.delete')->delete('/roles/{role}', [RoleController::class, 'destroy']);

    // Permissions
    Route::middleware('permission:permissions.view')->group(function () {
        Route::get('/permissions', [PermissionController::class, 'index']);
        Route::get('/permissions/{permission}', [PermissionController::class, 'show']);
    });
    Route::middleware('permission:permissions.create')->post('/permissions', [PermissionController::class, 'store']);
    Route::middleware('permission:permissions.edit')->put('/permissions/{permission}', [PermissionController::class, 'update']);
    Route::middleware('permission:permissions.delete')->delete('/permissions/{permission}', [PermissionController::class, 'destroy']);

    // Users
    Route::middleware('permission:users.view')->group(function () {
        Route::get('/users', [UserController::class, 'index']);
        Route::get('/users/{user}', [UserController::class, 'show']);
    });
    Route::middleware('permission:users.create')->post('/users', [UserController::class, 'store']);
    Route::middleware('permission:users.edit')->group(function () {
        Route::put('/users/{user}', [UserController::class, 'update']);
        Route::post('/users/{user}/roles', [UserController::class, 'assignRoles']);
        Route::delete('/users/{user}/roles/{role}', [UserController::class, 'revokeRole']);
    });
    Route::middleware('permission:users.delete')->delete('/users/{user}', [UserController::class, 'destroy']);

    // === Postone Account Types (CRUD) ===
    Route::middleware('permission:account-types.view,shipments.view')->group(function () {
        Route::get('/account-types', [PostoneAccountTypeController::class, 'index']);
        Route::get('/account-types/{postoneAccountType}', [PostoneAccountTypeController::class, 'show']);
    });
    Route::middleware('permission:account-types.create')->post('/account-types', [PostoneAccountTypeController::class, 'store']);
    Route::middleware('permission:account-types.edit')->put('/account-types/{postoneAccountType}', [PostoneAccountTypeController::class, 'update']);
    Route::middleware('permission:account-types.delete')->delete('/account-types/{postoneAccountType}', [PostoneAccountTypeController::class, 'destroy']);

    // === Postone Sessions ===
    Route::middleware('permission:sessions.view')->get('/postone-sessions', [PostoneSessionController::class, 'index']);
    Route::middleware('permission:sessions.delete')->delete('/postone-sessions/{postoneSession}', [PostoneSessionController::class, 'destroy']);

    // === Postone Shipments ===
    Route::middleware('permission:shipments.view')->group(function () {
        Route::get('/shipments', [PostoneShipmentController::class, 'index']);
        Route::get('/shipments/{labelId}', [PostoneShipmentController::class, 'show']);
    });

    // === Postone Export Files ===
    Route::middleware('permission:shipments.view')->group(function () {
        Route::get('/export-files', [PostoneExportFileController::class, 'index']);
    });

    // === LINE Group Files ===
    Route::middleware('permission:line-files.view')->group(function () {
        Route::get('/line-files', [LineGroupFileController::class, 'index']);
        Route::get('/line-files/deposit-date-history', [LineGroupFileController::class, 'depositDateHistory']);
        Route::get('/line-extracted', [LineGroupExtractedFileController::class, 'index']);
        Route::get('/line-files/re-extract', [ThaipostImportController::class, 'previewByDateRange']);
        Route::get('/line-files/{fileId}/notes', [\App\Http\Controllers\Api\LineGroupFileNoteController::class, 'index']);
    });
    Route::middleware('permission:line-files.create')->group(function () {
        Route::post('/line-files/import', [ThaipostImportController::class, 'store']);
        Route::post('/line-files/re-extract', [ThaipostImportController::class, 'reExtractByDateRange']);
        Route::post('/line-files/{id}/extract', [ThaipostImportController::class, 'extractFromFile']);
        Route::post('/line-files/{fileId}/notes', [\App\Http\Controllers\Api\LineGroupFileNoteController::class, 'store']);
    });
    Route::middleware('permission:line-files.edit')->group(function () {
        Route::put('/line-files/notes/{id}', [\App\Http\Controllers\Api\LineGroupFileNoteController::class, 'update']);
        Route::patch('/line-files/{id}/toggle-active', [LineGroupFileController::class, 'toggleActive']);
        Route::put('/line-files/{id}/deposit-date', [LineGroupFileController::class, 'updateDepositDate']);
        Route::delete('/line-files/{id}/deposit-date', [LineGroupFileController::class, 'resetDepositDate']);
    });
    Route::middleware('permission:line-files.delete')->group(function () {
        Route::delete('/line-files/notes/{id}', [\App\Http\Controllers\Api\LineGroupFileNoteController::class, 'destroy']);
    });

    // === LINE Group Media ===
    Route::middleware('permission:line-media.view')->group(function () {
        Route::get('/line-media', [LineGroupMediaController::class, 'index']);
        Route::get('/line-media/{id}', [LineGroupMediaController::class, 'show']);
    });
    Route::middleware('permission:line-media.import')->post('/line-media', [LineGroupMediaController::class, 'store']);
    Route::middleware('permission:line-media.delete')->group(function () {
        Route::delete('/line-media/{id}', [LineGroupMediaController::class, 'destroy']);
        Route::patch('/line-media/{id}/restore', [LineGroupMediaController::class, 'restore']);
    });

    // === Thailand Post Acceptance ===
    Route::middleware('permission:thaipost.view')->group(function () {
        Route::get('/thaipost', [ThailandPostAcceptanceController::class, 'index']);
        Route::get('/thaipost/export', [ThailandPostAcceptanceController::class, 'export']);
        Route::get('/thaipost/{id}', [ThailandPostAcceptanceController::class, 'show']);
    });

    // === Shipment Acceptance Join (Shipments + Thailand Post) ===
    Route::middleware('permission:shipments.view')->group(function () {
        Route::get('/shipment-acceptance', [ShipmentAcceptanceController::class, 'index']);
        Route::get('/shipment-acceptance/export', [ShipmentAcceptanceController::class, 'export']);
    });

    // === ISCODE — SO Head ===
    Route::middleware('permission:iscode.view')->group(function () {
        Route::get('/iscode/so-head', [SoHeadController::class, 'index']);
        Route::get('/iscode/so-documents', [SoDocumentController::class, 'index']);
    });

    // === ISCODE — Line SO Report ===
    Route::middleware('permission:line-so.view')->group(function () {
        Route::get('/iscode/line-so', [LineSoController::class, 'index']);
        Route::get('/iscode/line-so/summary', [LineSoController::class, 'summary']);
        Route::get('/iscode/line-so/export', [LineSoController::class, 'export']);
        Route::get('/iscode/line-so/field-sale-areas', [LineSoController::class, 'fieldSaleAreas']);

        // Same report, ISCODE data from the replication database
        Route::get('/iscode/line-so-replication', [LineSoReplicationController::class, 'index']);
        Route::get('/iscode/line-so-replication/summary', [LineSoReplicationController::class, 'summary']);
        Route::get('/iscode/line-so-replication/sources', [LineSoReplicationController::class, 'sources']);
        Route::get('/iscode/line-so-replication/export', [LineSoReplicationController::class, 'export']);
        Route::get('/iscode/line-so-replication/field-sale-areas', [LineSoReplicationController::class, 'fieldSaleAreas']);
    });

    // === Master Data — Special Postal Zones ===
    Route::middleware('permission:special-zones.view')->group(function () {
        Route::get('/special-postal-zones', [SpecialPostalZoneController::class, 'index']);
    });
    Route::middleware('permission:special-zones.create')->post('/special-postal-zones', [SpecialPostalZoneController::class, 'store']);
    Route::middleware('permission:special-zones.edit')->put('/special-postal-zones/{id}', [SpecialPostalZoneController::class, 'update']);
    Route::middleware('permission:special-zones.delete')->delete('/special-postal-zones/{id}', [SpecialPostalZoneController::class, 'destroy']);

    // === Master Data — EMS Rates ===
    Route::middleware('permission:ems-rates.view')->group(function () {
        Route::get('/ems-rates', [EmsRateController::class, 'index']);
    });
    Route::middleware('permission:ems-rates.create')->post('/ems-rates', [EmsRateController::class, 'store']);
    Route::middleware('permission:ems-rates.edit')->group(function () {
        Route::put('/ems-rates/offset', [EmsRateController::class, 'updateOffset']);
        Route::put('/ems-rates/{id}', [EmsRateController::class, 'update']);
    });
    Route::middleware('permission:ems-rates.delete')->delete('/ems-rates/{id}', [EmsRateController::class, 'destroy']);

    // === Master Data (shared) ===
    Route::get('/master-banks', [MasterBankController::class, 'index']);

    // === Lazada ===
    // Shop list is also used as a filter dropdown by every Lazada data page
    Route::middleware('permission:lazada-shops.view,lazada-transactions.view,lazada-transactions-work.view,lazada-files.view,lazada-promotion.view,lazada-promotion-files.view')
        ->get('/lazada/shops', [LazadaShopController::class, 'index']);
    Route::middleware('permission:lazada-shops.view')->group(function () {
        Route::get('/lazada/auth-config', [LazadaShopController::class, 'authConfig']);
        Route::get('/lazada/shops/{id}/auth-url', [LazadaShopController::class, 'getAuthUrl']);
    });
    Route::middleware('permission:lazada-transactions.view')->get('/lazada/transactions', [LazadaTransactionController::class, 'index']);
    Route::middleware('permission:lazada-transactions-work.view')->group(function () {
        Route::get('/lazada/transactions-work', [LazadaTransactionWorkController::class, 'index']);
        Route::get('/lazada/transactions-work/ids', [LazadaTransactionWorkController::class, 'ids']);
    });
    Route::middleware('permission:lazada-transactions-work.edit')->group(function () {
        Route::patch('/lazada/transactions-work/bulk-transfer', [LazadaTransactionWorkController::class, 'bulkTransfer']);
        Route::post('/lazada/transactions-work/smart-undo', [LazadaTransactionWorkController::class, 'smartUndo']);
        Route::post('/lazada/transactions-work/sync-customers', [LazadaTransactionWorkController::class, 'syncCustomers']);
    });
    Route::middleware('permission:lazada-files.view')->get('/lazada/files', [LazadaTransactionFileController::class, 'index']);
    Route::middleware('permission:lazada-orders.view')->group(function () {
        Route::get('/lazada/orders', [LazadaOrderController::class, 'index']);
        Route::get('/lazada/order-options', [LazadaOrderController::class, 'options']);
        Route::get('/lazada/order-files', [LazadaOrderController::class, 'files']);
    });
    Route::middleware('permission:lazada-ads.view')->group(function () {
        Route::get('/lazada/ads', [LazadaAdsController::class, 'index']);
        Route::get('/lazada/ads-options', [LazadaAdsController::class, 'options']);
        Route::get('/lazada/ads-files', [LazadaAdsController::class, 'files']);
    });
    Route::middleware('permission:lazada-promotion.view')->group(function () {
        Route::get('/lazada/svc-transactions', [LazadaSvcController::class, 'index']);
        Route::get('/lazada/svc-options', [LazadaSvcController::class, 'options']);
    });
    Route::middleware('permission:lazada-promotion-files.view')->get('/lazada/svc-files', [LazadaSvcController::class, 'files']);
    Route::middleware('permission:lazada-shops.create')->post('/lazada/shops', [LazadaShopController::class, 'store']);
    Route::middleware('permission:lazada-shops.edit')->group(function () {
        Route::put('/lazada/shops/{id}', [LazadaShopController::class, 'update']);
        Route::post('/lazada/shops/{id}/exchange-token', [LazadaShopController::class, 'exchangeToken']);
        Route::post('/lazada/shops/{id}/refresh-token', [LazadaShopController::class, 'refreshToken']);
        Route::post('/lazada/shops/auto-refresh', [LazadaShopController::class, 'autoRefresh']);
    });
    Route::middleware('permission:lazada-shops.delete')->delete('/lazada/shops/{id}', [LazadaShopController::class, 'destroy']);
    // === Audit Logs ===
    Route::middleware('permission:audit_logs.view')->get('/audit-logs', [AuditLogController::class, 'index']);
    Route::post('/audit-logs', [AuditLogController::class, 'store']);

    // === Lazada Sessions (cookie-based) ===
    Route::middleware('permission:lazada-sessions.view')->group(function () {
        Route::get('/lazada/sessions', [LazadaSessionController::class, 'index']);
        Route::get('/lazada/sessions/shop-keys', [LazadaSessionController::class, 'shopKeys']);
        Route::get('/lazada/session-logs', [LazadaSessionLogController::class, 'index']);
    });
    Route::middleware('permission:lazada-sessions.create')->post('/lazada/sessions', [LazadaSessionController::class, 'store']);
    Route::middleware('permission:lazada-sessions.edit')->put('/lazada/sessions/{id}', [LazadaSessionController::class, 'update']);
    Route::middleware('permission:lazada-sessions.delete')->delete('/lazada/sessions/{id}', [LazadaSessionController::class, 'destroy']);

    Route::middleware('permission:lazada-invoices.view')->group(function () {
        Route::get('/lazada/invoices', [LazadaInvoiceController::class, 'index']);
    });

    // === TikTok ===
    // Shop list is also used as a filter dropdown by every TikTok data page
    Route::middleware('permission:tiktok-shops.view,tiktok-transactions.view,tiktok-files.view,tiktok-orders.view,tiktok-order-files.view,tiktok-tax-invoices.view')
        ->get('/tiktok/shops', [TikTokShopController::class, 'index']);
    Route::middleware('permission:tiktok-shops.view')->group(function () {
        Route::get('/tiktok/auth-config', [TikTokShopController::class, 'authConfig']);
        Route::get('/tiktok/shops/{id}/auth-url', [TikTokShopController::class, 'getAuthUrl']);
    });
    Route::middleware('permission:tiktok-transactions.view')->get('/tiktok/transactions', [TikTokTransactionController::class, 'index']);
    Route::middleware('permission:tiktok-files.view')->get('/tiktok/files', [TikTokTransactionFileController::class, 'index']);
    Route::middleware('permission:tiktok-orders.view')->group(function () {
        Route::get('/tiktok/orders', [TikTokOrderController::class, 'index']);
        Route::get('/tiktok/order-statuses', [TikTokOrderController::class, 'statuses']);
    });
    Route::middleware('permission:tiktok-order-files.view')->get('/tiktok/order-files', [TikTokOrderController::class, 'files']);
    Route::middleware('permission:tiktok-tax-invoices.view')->group(function () {
        Route::get('/tiktok/tax-invoices', [TikTokTaxInvoiceController::class, 'index']);
        Route::get('/tiktok/tax-invoices/{fileId}/documents', [TikTokTaxInvoiceController::class, 'documents'])->whereNumber('fileId');
        Route::get('/tiktok/tax-invoice-types', [TikTokTaxInvoiceController::class, 'types']);
        Route::get('/tiktok/tax-invoice-documents/{id}/download', [TikTokTaxInvoiceController::class, 'documentDownload'])->whereNumber('id');
    });
    Route::middleware('permission:tiktok-shops.create')->post('/tiktok/shops', [TikTokShopController::class, 'store']);
    Route::middleware('permission:tiktok-shops.edit')->group(function () {
        Route::put('/tiktok/shops/{id}', [TikTokShopController::class, 'update']);
        Route::post('/tiktok/shops/{id}/exchange-token', [TikTokShopController::class, 'exchangeToken']);
        Route::post('/tiktok/shops/{id}/refresh-token', [TikTokShopController::class, 'refreshToken']);
        Route::post('/tiktok/shops/auto-refresh', [TikTokShopController::class, 'autoRefresh']);
    });
    Route::middleware('permission:tiktok-shops.delete')->delete('/tiktok/shops/{id}', [TikTokShopController::class, 'destroy']);

    // === Shopee ===
    // Shop list is also used as a filter dropdown by every Shopee data page
    Route::middleware('permission:shopee-shops.view,shopee-transactions.view,shopee-files.view,shopee-orders.view,shopee-order-files.view,shopee-wallet-transactions.view,shopee-wallet-files.view,shopee-etax.view,shopee-ads.view,shopee-sync-logs.view')
        ->get('/shopee/shops', [ShopeeShopController::class, 'index']);
    Route::middleware('permission:shopee-shops.view')->group(function () {
        Route::get('/shopee/auth-config', [ShopeeShopController::class, 'authConfig']);
        Route::get('/shopee/shops/{shopId}/auth-url', [ShopeeShopController::class, 'getAuthUrl']);
    });
    Route::middleware('permission:shopee-transactions.view')->get('/shopee/transactions', [ShopeeTransactionController::class, 'index']);
    Route::middleware('permission:shopee-files.view')->get('/shopee/files', [ShopeeTransactionFileController::class, 'index']);
    Route::middleware('permission:shopee-orders.view')->get('/shopee/orders', [ShopeeOrderItemController::class, 'index']);
    Route::middleware('permission:shopee-order-files.view')->get('/shopee/order-files', [ShopeeOrderFileController::class, 'index']);
    Route::middleware('permission:shopee-wallet-transactions.view')->get('/shopee/wallet-transactions', [ShopeeWalletTransactionController::class, 'index']);
    Route::middleware('permission:shopee-wallet-files.view')->get('/shopee/wallet-files', [ShopeeWalletFileController::class, 'index']);
    Route::middleware('permission:shopee-sync-logs.view')->group(function () {
        Route::get('/shopee/wallet-sync-logs', [ShopeeWalletSyncLogController::class, 'index']);
        Route::get('/shopee/order-sync-logs', [ShopeeOrderSyncLogController::class, 'index']);
        Route::get('/shopee/income-sync-logs', [ShopeeIncomeSyncLogController::class, 'index']);
    });
    Route::middleware('permission:shopee-shops.create')->post('/shopee/shops', [ShopeeShopController::class, 'store']);
    Route::middleware('permission:shopee-shops.edit')->group(function () {
        Route::put('/shopee/shops/{shopId}', [ShopeeShopController::class, 'update']);
        Route::post('/shopee/shops/{shopId}/exchange-token', [ShopeeShopController::class, 'exchangeToken']);
        Route::post('/shopee/shops/{shopId}/refresh-token', [ShopeeShopController::class, 'refreshToken']);
    });
    Route::middleware('permission:shopee-shops.delete')->delete('/shopee/shops/{shopId}', [ShopeeShopController::class, 'destroy']);

    // === Shopee Sessions (cookie-based) ===
    Route::middleware('permission:shopee-sessions.view')->group(function () {
        Route::get('/shopee/sessions', [ShopeeSessionController::class, 'index']);
        Route::get('/shopee/sessions/shop-keys', [ShopeeSessionController::class, 'shopKeys']);
        Route::get('/shopee/session-logs', [ShopeeSessionLogController::class, 'index']);
    });
    Route::middleware('permission:shopee-sessions.create')->post('/shopee/sessions', [ShopeeSessionController::class, 'store']);
    Route::middleware('permission:shopee-sessions.edit')->group(function () {
        Route::put('/shopee/sessions/{id}', [ShopeeSessionController::class, 'update']);
        Route::post('/shopee/sessions/{id}/trigger-capture', [ShopeeSessionController::class, 'triggerCapture']);
    });
    Route::middleware('permission:shopee-sessions.delete')->delete('/shopee/sessions/{id}', [ShopeeSessionController::class, 'destroy']);

    // === Shopee e-Tax (Tax Invoices) ===
    Route::middleware('permission:shopee-etax.view')->group(function () {
        Route::get('/shopee/etax-files', [ShopeeEtaxController::class, 'index']);
        Route::get('/shopee/etax-files/{fileId}/documents', [ShopeeEtaxController::class, 'documents']);
    });

    // === Shopee Ads (ค่าใช้จ่ายโฆษณา) ===
    Route::middleware('permission:shopee-ads.view')->group(function () {
        Route::get('/shopee/ads-files', [ShopeeAdsController::class, 'index']);
        Route::get('/shopee/ads-files/{fileId}/transactions', [ShopeeAdsController::class, 'transactions']);
        Route::get('/shopee/ads-files/{fileId}/download', [ShopeeAdsController::class, 'download']);
        Route::get('/shopee/ads-transactions', [ShopeeAdsController::class, 'allTransactions']);
    });

    // === MT — CRC ===
    Route::prefix('crc')->group(function () {
        Route::middleware('permission:crc-audit-logs.view')->group(function () {
            Route::get('/audit-logs', [CrcController::class, 'auditLogs']);
            Route::get('/audit-log-topics', [CrcController::class, 'auditLogTopics']);
        });
        Route::middleware('permission:crc-price-compensate.view')->group(function () {
            Route::get('/price-compensate-files', [CrcController::class, 'priceCompensateFiles']);
            Route::get('/price-compensate', [CrcController::class, 'priceCompensate']);
            Route::get('/files/price-compensate/{id}/download', [CrcController::class, 'download'])
                ->defaults('type', 'price-compensate')->whereNumber('id');
        });
        Route::middleware('permission:crc-remittance.view')->group(function () {
            Route::get('/remittance-files', [CrcController::class, 'remittanceFiles']);
            Route::get('/remittance', [CrcController::class, 'remittance']);
            Route::get('/files/remittance/{id}/download', [CrcController::class, 'download'])
                ->defaults('type', 'remittance')->whereNumber('id');
        });
        Route::middleware('permission:crc-summary-report.view')->group(function () {
            Route::get('/summary-report-files', [CrcController::class, 'summaryReportFiles']);
            Route::get('/summary-report', [CrcController::class, 'summaryReport']);
            Route::get('/summary-report-daily', [CrcController::class, 'summaryReportDaily']);
            Route::get('/files/summary-report/{id}/download', [CrcController::class, 'download'])
                ->defaults('type', 'summary-report')->whereNumber('id');
        });
    });

    // === MT — HP-MH ===
    Route::prefix('hpmh')->group(function () {
        Route::middleware('permission:hpmh-audit-logs.view')->group(function () {
            Route::get('/audit-logs', [HpmhController::class, 'auditLogs']);
            Route::get('/audit-log-topics', [HpmhController::class, 'auditLogTopics']);
        });
        // Correspondence documents are also used as reference options by the Coupon / Leaflet pages
        Route::middleware('permission:hpmh-correspondence.view,hpmh-coupons.view,hpmh-leaflets.view')->group(function () {
            Route::get('/correspondence', [HpmhController::class, 'correspondence']);
            Route::get('/files/{type}/{id}/download', [HpmhController::class, 'download'])
                ->whereIn('type', ['correspondence', 'attachment'])
                ->whereNumber('id');
        });
        Route::middleware('permission:hpmh-correspondence.view')->get('/correspondence-files', [HpmhController::class, 'correspondenceFiles']);
        Route::middleware('permission:hpmh-coupons.view')->get('/coupons', [HpmhController::class, 'coupons']);
        Route::middleware('permission:hpmh-leaflets.view')->get('/leaflets', [HpmhController::class, 'leaflets']);

        // Vendor 3263 — Compensate (file → compensate → document → sale item)
        Route::middleware('permission:hpmh-compensate.view')->group(function () {
            Route::get('/compensate-files', [HpmhController::class, 'compensateFiles']);
            Route::get('/compensate-files/{fileId}/compensates', [HpmhController::class, 'compensates'])->whereNumber('fileId');
            Route::get('/compensate-documents', [HpmhController::class, 'compensateDocuments']);
            Route::get('/compensate-documents/{documentId}/sale-items', [HpmhController::class, 'compensateSaleItems'])->whereNumber('documentId');
            Route::get('/compensate-types', [HpmhController::class, 'compensateTypes']);
            Route::get('/files/compensate/{id}/download', [HpmhController::class, 'download'])
                ->defaults('type', 'compensate')->whereNumber('id');
            Route::get('/files/compensate-document/{id}/download', [HpmhController::class, 'download'])
                ->defaults('type', 'compensate-document')->whereNumber('id');
        });

        // Vendor 3263 — Sales Export
        Route::middleware('permission:hpmh-sales-export.view')->group(function () {
            Route::get('/sales-export', [HpmhController::class, 'salesExport']);
            Route::get('/sales-export-files', [HpmhController::class, 'salesExportFiles']);
            Route::get('/sales-export-options', [HpmhController::class, 'salesExportOptions']);
            Route::get('/files/sales-export/{id}/download', [HpmhController::class, 'download'])
                ->defaults('type', 'sales-export')->whereNumber('id');
        });

        // Vendor 501447 — บัญชีและการเงิน
        Route::middleware('permission:hpmh-pas.view')->group(function () {
            Route::get('/pas-files', [HpmhController::class, 'pasFiles']);
            Route::get('/pas', [HpmhController::class, 'pas']);
            Route::get('/pas-options', [HpmhController::class, 'pasOptions']);
            Route::get('/files/pas/{id}/download', [HpmhController::class, 'download'])
                ->defaults('type', 'pas')->whereNumber('id');
        });
        Route::middleware('permission:hpmh-receipts.view')->group(function () {
            Route::get('/receipt-files', [HpmhController::class, 'receiptFiles']);
            Route::get('/receipt-files/{fileId}/rows', [HpmhController::class, 'receiptFileRows'])->whereNumber('fileId');
            Route::get('/receipt-fiscal-years', [HpmhController::class, 'receiptFiscalYears']);
            Route::get('/receipt-documents/{id}/extract', [HpmhController::class, 'receiptExtract'])->whereNumber('id');
            Route::get('/files/receipt/{id}/download', [HpmhController::class, 'download'])
                ->defaults('type', 'receipt')->whereNumber('id');
            Route::get('/files/receipt-excel/{id}/download', [HpmhController::class, 'download'])
                ->defaults('type', 'receipt-excel')->whereNumber('id');
        });
    });

    // === MT — HP-MH RTV ===
    Route::middleware('permission:hpmh-rtv-return-slips.view')->prefix('hpmh-rtv')->group(function () {
        Route::get('/return-slips', [HpmhRtvController::class, 'returnSlips']);
        Route::get('/options', [HpmhRtvController::class, 'options']);
        Route::get('/files', [HpmhRtvController::class, 'files']);
        Route::get('/audit-logs', [HpmhRtvController::class, 'auditLogs']);
        Route::get('/audit-log-topics', [HpmhRtvController::class, 'auditLogTopics']);
        Route::get('/files/{id}/download', [HpmhRtvController::class, 'downloadFile'])->whereNumber('id');
        Route::get('/documents/{id}/download', [HpmhRtvController::class, 'downloadDocument'])->whereNumber('id');
        Route::get('/documents/{id}/extract', [HpmhRtvController::class, 'documentExtract'])->whereNumber('id');
        Route::get('/extract-status', [HpmhRtvController::class, 'extractStatus']);
        // edit = read pending PDFs into hpmh_rtv.return_slip_extract (the page's "ประมวลผล" button)
        Route::middleware('permission:hpmh-rtv-return-slips.edit')
            ->post('/extract-pending', [HpmhRtvController::class, 'extractPending']);
    });

    // === MT — HP-MH RTV: product lines read out of the return slip PDFs ===
    Route::middleware('permission:hpmh-rtv-return-items.view')->prefix('hpmh-rtv/return-items')->group(function () {
        Route::get('/', [HpmhRtvReturnItemController::class, 'index']);
        Route::get('/summary', [HpmhRtvReturnItemController::class, 'summary']);
        Route::get('/options', [HpmhRtvReturnItemController::class, 'options']);
        // processing coverage + the slip PDF, for users who have this page but not the return slip page
        Route::get('/status', [HpmhRtvController::class, 'extractStatus']);
        Route::get('/documents/{id}/download', [HpmhRtvController::class, 'downloadDocument'])->whereNumber('id');
    });

    // === MT — HP-MH Stock ===
    Route::middleware('permission:hpmh-stock-inventory.view')->prefix('hpmh-stock')->group(function () {
        Route::get('/inventory', [HpmhStockController::class, 'inventory']);
        Route::get('/options', [HpmhStockController::class, 'options']);
        Route::get('/files', [HpmhStockController::class, 'files']);
        Route::get('/files/{fileId}/csvs', [HpmhStockController::class, 'fileCsvs'])->whereNumber('fileId');
        Route::get('/audit-logs', [HpmhStockController::class, 'auditLogs']);
        Route::get('/audit-log-topics', [HpmhStockController::class, 'auditLogTopics']);
        Route::get('/files/{id}/download', [HpmhStockController::class, 'downloadFile'])->whereNumber('id');
    });

    // === MT — DH ===
    Route::middleware('permission:dh-sales-report.view')->prefix('dh')->group(function () {
        Route::get('/sales-report', [DhController::class, 'salesReport']);
        Route::get('/branches', [DhController::class, 'branches']);
        Route::get('/options', [DhController::class, 'options']);
        Route::get('/files', [DhController::class, 'files']);
        Route::get('/audit-logs', [DhController::class, 'auditLogs']);
        Route::get('/audit-log-topics', [DhController::class, 'auditLogTopics']);
        Route::get('/files/{id}/download', [DhController::class, 'downloadFile'])->whereNumber('id');
    });

    // === Other — ติดตามงาน PC (EDI / LINE) ===
    // One permission per menu (same pattern as MT / E-Commerce)
    Route::prefix('pc-tracking')->group(function () {
        Route::middleware('permission:pc-line-orders.view')
            ->get('/order-messages', [PcTrackingController::class, 'orderMessages']);
        Route::middleware('permission:pc-line-messages.view')
            ->get('/messages', [PcTrackingController::class, 'messages']);

        Route::middleware('permission:pc-line-settings.view')->group(function () {
            Route::get('/users', [PcTrackingController::class, 'users']);
            Route::get('/groups', [PcTrackingController::class, 'groups']);
            Route::get('/channels', [PcTrackingController::class, 'channels']);
        });

        // VRM (HomePro) sales — schema vrm in the EDI database
        Route::middleware('permission:pc-vrm-sales.view')->group(function () {
            Route::get('/vrm/options', [VrmController::class, 'options']);
            Route::get('/vrm/pivot', [VrmController::class, 'pivot']);
            Route::get('/vrm/export', [VrmController::class, 'export']);
        });
        Route::middleware('permission:pc-vrm-batches.view')->group(function () {
            Route::get('/vrm/batches', [VrmController::class, 'batches']);
            Route::get('/vrm/batches/{id}/download', [VrmController::class, 'downloadBatch'])->whereNumber('id');
            Route::get('/vrm/batches/{id}/rows', [VrmController::class, 'batchRows'])->whereNumber('id');
        });
    });

    // === Other — PC SHOP PK (LINE bot, n8n_database schema pc_shop_pk) ===
    Route::prefix('pc-shop-pk')->group(function () {
        Route::middleware('permission:pc-shop-pk-orders.view')
            ->get('/order-messages', [PcShopPkController::class, 'orderMessages']);
        Route::middleware('permission:pc-shop-pk-dashboard.view')
            ->get('/order-dashboard', [PcShopPkController::class, 'orderDashboard']);
        Route::middleware('permission:pc-shop-pk-messages.view')
            ->get('/messages', [PcShopPkController::class, 'messages']);
        Route::middleware('permission:pc-shop-pk-orders.view,pc-shop-pk-messages.view,pc-shop-pk-dashboard.view,pc-shop-pk-patterns.view')
            ->get('/group-options', [PcShopPkController::class, 'groupOptions']);
        Route::middleware('permission:pc-shop-pk-orders.view,pc-shop-pk-messages.view,pc-shop-pk-patterns.view')
            ->get('/user-options', [PcShopPkController::class, 'userOptions']);

        Route::middleware('permission:pc-shop-pk-settings.view')->group(function () {
            Route::get('/users', [PcShopPkController::class, 'users']);
            Route::get('/groups', [PcShopPkController::class, 'groups']);
            Route::get('/channels', [PcShopPkController::class, 'channels']);
        });

        // Customer master (pc_shop_pk.customers ↔ line_groups.group_id)
        Route::middleware('permission:pc-shop-pk-customers.view')
            ->get('/customers', [PcShopPkController::class, 'customers']);
        Route::middleware('permission:pc-shop-pk-customers.edit')->group(function () {
            Route::get('/customers/options', [PcShopPkController::class, 'customerOptions']);
            Route::post('/customers', [PcShopPkController::class, 'storeCustomer']);
            Route::put('/customers/{id}', [PcShopPkController::class, 'updateCustomer'])->whereNumber('id');
            Route::delete('/customers/{id}', [PcShopPkController::class, 'destroyCustomer'])->whereNumber('id');
        });

        // Order-message patterns (parsing rules used by the n8n bot) + unmatched messages
        Route::middleware('permission:pc-shop-pk-patterns.view')->group(function () {
            Route::get('/patterns', [PcShopPkController::class, 'patterns']);
            Route::post('/patterns/test', [PcShopPkController::class, 'testPattern']);
            Route::get('/unmatched', [PcShopPkController::class, 'unmatched']);
        });
        Route::middleware('permission:pc-shop-pk-patterns.edit')->group(function () {
            Route::post('/patterns', [PcShopPkController::class, 'storePattern']);
            Route::put('/patterns/{id}', [PcShopPkController::class, 'updatePattern'])->whereNumber('id');
            Route::delete('/patterns/{id}', [PcShopPkController::class, 'destroyPattern'])->whereNumber('id');
            Route::post('/reparse', [PcShopPkController::class, 'reparse']);
        });
    });

    // === User Preferences ===
    Route::get('/user-preferences/{key}', [UserPreferenceController::class, 'show'])->where('key', '[a-z0-9._-]+');
    Route::put('/user-preferences/{key}', [UserPreferenceController::class, 'upsert'])->where('key', '[a-z0-9._-]+');

    // === Master Data — Domestic Letter Rates ===
    Route::middleware('permission:domestic-letter-rates.view')->group(function () {
        Route::get('/domestic-letter-rates', [DomesticLetterRateController::class, 'index']);
    });
    Route::middleware('permission:domestic-letter-rates.create')->post('/domestic-letter-rates', [DomesticLetterRateController::class, 'store']);
    Route::middleware('permission:domestic-letter-rates.edit')->group(function () {
        Route::put('/domestic-letter-rates/offset', [DomesticLetterRateController::class, 'updateOffset']);
        Route::put('/domestic-letter-rates/{id}', [DomesticLetterRateController::class, 'update']);
    });
    Route::middleware('permission:domestic-letter-rates.delete')->delete('/domestic-letter-rates/{id}', [DomesticLetterRateController::class, 'destroy']);
});
