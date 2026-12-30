<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use App\Models\Frontform;

class FormController extends Controller
{
    /**
     * Create a new controller instance.
     *
     * @return void
     */
    public function __construct()
    {
        //$this->middleware('auth');
    }

    /**
     * Validate and store an enquiry form submission.
     *
     * @return \Illuminate\Http\RedirectResponse
     */
    public function submitForm(Request $request)
    {
        $validated = $request->validate([
            'formType' => ['required', 'string', 'max:100'],
            'uname' => ['required', 'string', 'max:120'],
            'uemail' => ['required', 'email', 'max:190'],
            'uphone' => ['nullable', 'string', 'max:30'],
            'usubject' => ['nullable', 'string', 'max:200'],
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

        $formType = $validated['formType'];
        unset($validated['formType']);

        Frontform::create([
            'formType' => $formType,
            'formData' => json_encode($validated, JSON_UNESCAPED_UNICODE),
        ]);

        return redirect()->route('enquiry-form')->with(['formSuccessMessage' => 'Enquiry submitted successfully!']);
    }
}
