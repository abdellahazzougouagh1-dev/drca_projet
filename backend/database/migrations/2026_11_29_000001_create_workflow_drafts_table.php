<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('workflow_drafts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('type', 40);
            $table->string('entity_id')->nullable();
            $table->string('phase', 100)->nullable();
            $table->string('reference')->nullable();
            $table->json('data');
            $table->string('status', 20)->default('in_progress');
            $table->timestamps();
            $table->unique(['user_id', 'type']);
            $table->index(['user_id', 'status', 'updated_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('workflow_drafts');
    }
};
