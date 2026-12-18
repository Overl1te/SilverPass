<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('translations', function (Blueprint $table) {
            $table->id();
            $table->string('locale', 16);
            $table->string('key');
            $table->text('value');
            $table->timestamps();
            $table->unique(['locale', 'key']);
        });

        Schema::create('content_entries', function (Blueprint $table) {
            $table->id();
            $table->string('type', 32)->index();
            $table->string('slug');
            $table->string('status', 16)->default('draft')->index();
            $table->string('verification_status', 32)->default('unverified');
            $table->timestamp('verified_at')->nullable();
            $table->string('source_url', 2048)->nullable();
            $table->timestamps();
            $table->unique(['type', 'slug']);
        });

        Schema::create('content_translations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('content_entry_id')->constrained()->cascadeOnDelete();
            $table->string('locale', 16);
            $table->string('title');
            $table->text('summary')->nullable();
            $table->longText('body')->nullable();
            $table->string('seo_title')->nullable();
            $table->text('seo_description')->nullable();
            $table->timestamps();
            $table->unique(['content_entry_id', 'locale']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('content_translations');
        Schema::dropIfExists('content_entries');
        Schema::dropIfExists('translations');
    }
};
