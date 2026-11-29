<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\WorkflowDraft;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class WorkflowDraftController extends Controller
{
    private const TYPES = ['appel_offres', 'bon_commande', 'convention', 'consultation'];

    public function index(Request $request)
    {
        WorkflowDraft::query()
            ->where('user_id', $request->user()->id)
            ->where('status', 'in_progress')
            ->where('updated_at', '<', now()->subDays(90))
            ->update(['status' => 'cancelled', 'data' => []]);

        return WorkflowDraft::query()
            ->where('user_id', $request->user()->id)
            ->where('status', 'in_progress')
            ->orderByDesc('updated_at')
            ->get();
    }

    public function show(Request $request, string $type)
    {
        abort_unless(in_array($type, self::TYPES, true), 404);

        return WorkflowDraft::query()
            ->where('user_id', $request->user()->id)
            ->where('type', $type)
            ->where('status', 'in_progress')
            ->first();
    }

    public function save(Request $request, string $type)
    {
        abort_unless(in_array($type, self::TYPES, true), 404);

        $validated = $request->validate([
            'entity_id' => ['nullable', 'string', 'max:100'],
            'phase' => ['nullable', 'string', 'max:100'],
            'reference' => ['nullable', 'string', 'max:255'],
            'data' => ['required', 'array'],
            'status' => ['sometimes', Rule::in(['in_progress', 'completed', 'cancelled'])],
        ]);

        $draft = WorkflowDraft::query()->updateOrCreate(
            ['user_id' => $request->user()->id, 'type' => $type],
            $validated + ['status' => 'in_progress']
        );

        return response()->json($draft);
    }

    public function destroy(Request $request, string $type)
    {
        abort_unless(in_array($type, self::TYPES, true), 404);

        WorkflowDraft::query()
            ->where('user_id', $request->user()->id)
            ->where('type', $type)
            ->update(['status' => 'cancelled', 'data' => []]);

        return response()->noContent();
    }
}
