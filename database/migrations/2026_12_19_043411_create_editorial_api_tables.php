<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('editor_tokens', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->char('token_hash', 64)->unique();
            $table->json('scopes');
            $table->timestamp('expires_at');
            $table->timestamp('revoked_at')->nullable();
            $table->timestamps();
        });
        Schema::create('editor_revisions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('content_entry_id')->constrained()->cascadeOnDelete();
            $table->string('locale', 16);
            $table->json('payload');
            $table->char('base_hash', 64);
            $table->timestamps();
        });
        Schema::create('editor_media', function (Blueprint $table) {
            $table->id();
            $table->string('path')->unique();
            $table->string('mime', 100);
            $table->unsignedBigInteger('size');
            $table->string('title');
            $table->string('alt')->default('');
            $table->timestamps();
        });
        Schema::create('editor_audit', function (Blueprint $table) {
            $table->id();
            $table->foreignId('editor_token_id')->nullable()->constrained('editor_tokens')->nullOnDelete();
            $table->string('action', 80);
            $table->string('resource', 80);
            $table->string('resource_id', 80)->nullable();
            $table->timestamp('created_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('editor_audit');
        Schema::dropIfExists('editor_media');
        Schema::dropIfExists('editor_revisions');
        Schema::dropIfExists('editor_tokens');
    }
};
