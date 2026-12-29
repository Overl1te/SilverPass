<?php

use App\Http\Controllers\EditorialApiController;
use Illuminate\Support\Facades\Route;

Route::get('entries', [EditorialApiController::class, 'entries']);
Route::get('entries/{id}', [EditorialApiController::class, 'entry'])->whereNumber('id');
Route::post('entries', [EditorialApiController::class, 'save']);
Route::put('entries/{id}', [EditorialApiController::class, 'save'])->whereNumber('id');
Route::post('entries/{id}/publish', [EditorialApiController::class, 'publish'])->whereNumber('id');
Route::delete('entries/{id}', [EditorialApiController::class, 'delete'])->whereNumber('id');
Route::post('revisions/{id}/approve', [EditorialApiController::class, 'approve'])->whereNumber('id');
Route::get('translations', [EditorialApiController::class, 'translations']);
Route::get('translations/{key}', [EditorialApiController::class, 'translationDetail']);
Route::put('translations/{key}', [EditorialApiController::class, 'translation']);
Route::get('tier-list', [EditorialApiController::class, 'tierList']);
Route::put('tier-list', [EditorialApiController::class, 'saveTierList']);
Route::post('preview', [EditorialApiController::class, 'preview']);
Route::get('media', [EditorialApiController::class, 'media']);
Route::get('legacy-media', [EditorialApiController::class, 'legacyMedia']);
Route::post('legacy-media/import', [EditorialApiController::class, 'importLegacyMedia']);
Route::post('media', [EditorialApiController::class, 'upload']);
Route::get('media/{id}', [EditorialApiController::class, 'mediaDetail'])->whereNumber('id');
Route::put('media/{id}', [EditorialApiController::class, 'updateMedia'])->whereNumber('id');
Route::delete('media/{id}', [EditorialApiController::class, 'deleteMedia'])->whereNumber('id');
