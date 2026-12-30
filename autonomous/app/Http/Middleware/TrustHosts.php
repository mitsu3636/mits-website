<?php

namespace App\Http\Middleware;

use Illuminate\Http\Middleware\TrustHosts as Middleware;

class TrustHosts extends Middleware
{
    /**
     * Get the host patterns that should be trusted.
     *
     * @return array<int, string|null>
     */
    public function hosts()
    {
        return array_filter([
            $this->allSubdomainsOfApplicationUrl(),
            '^([a-z0-9-]+\.)*mitscloud\.in$',
            '^([a-z0-9-]+\.)*mits\.ac\.in$',
        ]);
    }
}
