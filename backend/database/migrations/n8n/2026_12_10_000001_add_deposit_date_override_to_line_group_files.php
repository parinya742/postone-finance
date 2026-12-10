<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Deposit-date override per service file (รายการไฟล์บริการ → แก้วันที่รับฝาก).
 *
 * line_group_files.deposit_date        — date applied to every row of the file (time of day is kept per row)
 * thailand_post_acceptance.deposit_datetime_original — the value read from the file, kept so the change can be traced/undone
 *
 * Stored on the file header (not only on the rows) so re-extract / re-import applies it again
 * instead of writing the file's original date back.
 */
return new class extends Migration
{
    protected $connection = 'n8n';

    public function up(): void
    {
        Schema::connection('n8n')->table('line_group_files', function (Blueprint $table) {
            $table->date('deposit_date')->nullable();
            $table->text('deposit_date_note')->nullable();
            $table->string('deposit_date_updated_by', 255)->nullable();
            $table->timestamp('deposit_date_updated_at')->nullable();
        });

        Schema::connection('n8n')->table('thailand_post_acceptance', function (Blueprint $table) {
            $table->text('deposit_datetime_original')->nullable();
        });
    }

    public function down(): void
    {
        Schema::connection('n8n')->table('thailand_post_acceptance', function (Blueprint $table) {
            $table->dropColumn('deposit_datetime_original');
        });

        Schema::connection('n8n')->table('line_group_files', function (Blueprint $table) {
            $table->dropColumn(['deposit_date', 'deposit_date_note', 'deposit_date_updated_by', 'deposit_date_updated_at']);
        });
    }
};
