<?php

namespace App\Http\Middleware;

use Illuminate\Http\Middleware\TrustProxies as Middleware;
use Illuminate\Http\Request;

class TrustProxies extends Middleware
{
    /**
     * The trusted proxies for this application.
     * Configured via TRUSTED_PROXIES env (e.g. Cloudflare proxy IPs or REMOTE_ADDR),
     * instead of trusting arbitrary X-Forwarded-* headers from all clients.
     *
     * @var array<int, string>|string|null
     */
    protected $proxies;

    /**
     * The headers that should be used to detect proxies.
     * X-Forwarded-Host is intentionally omitted to prevent host header spoofing.
     *
     * @var int
     */
    protected $headers =
        Request::HEADER_X_FORWARDED_FOR |
        Request::HEADER_X_FORWARDED_PORT |
        Request::HEADER_X_FORWARDED_PROTO |
        Request::HEADER_X_FORWARDED_AWS_ELB;

    public function __construct()
    {
        $configured = env('TRUSTED_PROXIES');
        $this->proxies = $configured ? array_map('trim', explode(',', $configured)) : null;
    }
}
