<?php

use App\Models\User;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('auth:prune-unverified {--hours=24 : Delete manual accounts that stay unverified beyond this many hours}', function () {
    $hours = max(1, (int) $this->option('hours'));
    $cutoff = now()->subHours($hours);

    $deleted = User::query()
        ->whereNull('email_verified_at')
        ->whereNull('google_id')
        ->whereNotNull('password')
        ->where('created_at', '<=', $cutoff)
        ->delete();

    $this->info("Deleted {$deleted} unverified account(s) older than {$hours} hour(s).");
})->purpose('Delete stale manual accounts that never completed OTP verification');

Schedule::command('auth:prune-unverified --hours=24')
    ->dailyAt('02:15')
    ->withoutOverlapping();
