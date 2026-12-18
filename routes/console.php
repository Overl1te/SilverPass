<?php

use App\Models\User;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('admin:create', function () {
    if (User::where('is_admin', true)->exists()) {
        $this->error('Администратор уже существует.');

        return 1;
    }
    $email = $this->ask('Электронная почта');
    $password = $this->secret('Пароль (минимум 12 символов)');
    $confirmation = $this->secret('Повторите пароль');
    $validator = Validator::make(compact('email', 'password', 'confirmation'), [
        'email' => ['required', 'email', 'unique:users,email'],
        'password' => ['required', 'string', 'min:12', 'same:confirmation'],
    ]);
    if ($validator->fails()) {
        foreach ($validator->errors()->all() as $error) {
            $this->error($error);
        }

        return 1;
    }
    $user = new User(['name' => 'Administrator', 'email' => $email]);
    $user->password = Hash::make($password);
    $user->is_admin = true;
    $user->save();
    $this->info('Администратор создан.');
})->purpose('Create the initial administrator');
