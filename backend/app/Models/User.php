<?php
// ============================================================
// FILE: app/Models/User.php
// REPLACE seluruh isi file ini
// Kolom: id, name, email, google_id, avatar, password, timestamps
// Support: Login biasa + Google OAuth
// ============================================================

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable;

    protected $table = 'users';

protected $fillable = [
    'name',
    'email',
    'password',
    'google_id',
    'avatar',
    'no_telepon',
    'alamat',
    'role',
];

    protected $hidden = [
        'password',
        'remember_token',
        'google_id',        
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password'          => 'hashed',
        ];
    }

    public function isAdmin(): bool
    {
        return $this->role === 'admin';
    }
}
