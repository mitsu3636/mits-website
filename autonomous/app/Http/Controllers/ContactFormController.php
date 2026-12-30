<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use App\Models\ContactData;

class ContactFormController extends Controller
{
    public function reactout(Request $request)
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:190'],
            'subject' => ['nullable', 'string', 'max:200'],
            'message' => ['nullable', 'string', 'max:4000'],
        ]);

        $recaptchaSecret = config('services.recaptcha.secret');
        $recaptchaKey = config('services.recaptcha.key');
        if (!empty($recaptchaSecret) && !empty($recaptchaKey)) {
            $token = $request->input('g-recaptcha-response');
            if (empty($token)) {
                return redirect()->back()->withErrors(['g-recaptcha-response' => 'Please verify the reCAPTCHA challenge.'])->withInput();
            }
            $verify = Http::asForm()->timeout(5)->post('https://www.google.com/recaptcha/api/siteverify', [
                'secret' => $recaptchaSecret,
                'response' => $token,
                'remoteip' => $request->ip(),
            ]);
            if (!$verify->ok() || !($verify->json('success') === true)) {
                return redirect()->back()->withErrors(['g-recaptcha-response' => 'reCAPTCHA verification failed. Please try again.'])->withInput();
            }
        }

        $entry = new ContactData;
        $entry->name = $validated['name'];
        $entry->email = $validated['email'];
        $entry->subject = $validated['subject'] ?? '';
        $entry->message = $validated['message'] ?? '';
        $entry->save();

        return redirect()->back()->with(['msg' => 'Your Form submitted successfully']);
    }
}
