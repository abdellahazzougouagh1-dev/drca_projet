<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class WorkflowDraft extends Model
{
    protected $fillable = [
        'user_id', 'type', 'entity_id', 'phase', 'reference', 'data', 'status',
    ];

    protected function casts(): array
    {
        return ['data' => 'array'];
    }
}
