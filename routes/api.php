<?php

use App\Http\Middleware\AuthenticateEditor;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->middleware(['throttle:120,1', AuthenticateEditor::class])->group(base_path('routes/editorial.php'));
