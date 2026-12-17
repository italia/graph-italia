import { AxiosError } from "axios";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import toast from "../../lib/toast";
import { Trans, useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import * as api from "../../lib/api";
import { broadcastAuth } from "../../lib/authChannel";
import { useUserStore } from "../../lib/store/user_store";
import { hasAcceptedTerms, markTermsAccepted } from "../../lib/termsAcceptance";
import { HOME_ROUTE } from "../../router";
import TermsAcceptanceText, { NewWindowLink } from "./TermsAcceptanceText";

const REPOSITORY_URL = "https://github.com/italia/graph-italia";

function SignIn({ setLogin }: { setLogin: (login: boolean) => void }) {
  const { t } = useTranslation("components", {
    keyPrefix: "components.auth.signin",
  });
  const { setUser } = useUserStore();
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({});
  const [message, setMessage] = useState("");
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const [resendInfo, setResendInfo] = useState<string | null>(null);
  const [resendFailed, setResendFailed] = useState(false);
  // SPID/CIE-only: terms must be accepted before the login redirect. Once this
  // browser has accepted the current version the checkbox gives way to a note.
  const [termsAlreadyAccepted] = useState(hasAcceptedTerms);
  const [termsChecked, setTermsChecked] = useState(false);
  const [termsError, setTermsError] = useState(false);
  const termsCheckboxRef = useRef<HTMLInputElement>(null);

  const onSubmit = async (submittedData: any) => {
    setMessage("");
    setResendInfo(null);
    const { email, password } = submittedData;
    try {
      const rememberMe = submittedData["remember-me"] ?? false;
      const result = await api.login({ email, password, rememberMe });
      console.log("Login result", result);
      if (result) {
        const user = await api.getUser();
        // console.log(user);
        setUser(user);
        broadcastAuth("login"); // let other open tabs pick up the new session
        navigate(HOME_ROUTE);
      } else {
        setMessage("Error while logging in");
      }
    } catch (error) {
      console.error("Error:", error);
      const errorMessage = api.getErrorMessage(error);
      setMessage(errorMessage);
      // The server message for an unverified account is stable enough to key on.
      // When matched, surface the "resend activation email" affordance.
      if (
        typeof errorMessage === "string" &&
        /verify your email/i.test(errorMessage)
      ) {
        setUnverifiedEmail(email);
      } else {
        setUnverifiedEmail(null);
      }
    }
  };

  async function handleResend() {
    if (!unverifiedEmail) return;
    try {
      await api.resendActivation(unverifiedEmail);
      const msg = t(`form.actions.resend.success`);
      setResendInfo(msg);
      setResendFailed(false);
      toast.success(msg);
    } catch (error) {
      const status = (error as AxiosError).response?.status;
      const msg =
        status === 429
          ? t(`form.actions.resend.tooMany`)
          : t(`form.actions.resend.error`);
      setResendInfo(msg);
      setResendFailed(true);
      toast.error(msg);
    }
  }

  function handleRecoverFlow() {
    navigate("/recover-password");
  }

  function handleOidcOnlyLogin() {
    if (!termsAlreadyAccepted && !termsChecked) {
      setTermsError(true);
      termsCheckboxRef.current?.focus();
      return;
    }
    markTermsAccepted();
    window.location.href = api.redirectToLoginOidc();
  }

  // SPID/CIE-only instance (ENABLE_PASSWORD_AUTH="false" on the server): no
  // password form and no separate signup — a first SPID/CIE login is redirected
  // by the server to the OIDC signup page.
  if (!api.isPasswordAuthEnabled()) {
    return (
      <div className="flex flex-1 flex-col justify-center px-4 py-12 sm:px-6 lg:flex-none lg:px-20 xl:px-24">
        <div className="mx-auto w-full  min-w-100 card bg-base-100 shadow-sm border border-base-200">
          <div className="card-body p-8">
            <h1 className="text-2xl font-bold leading-9 tracking-tight text-content">
              {t(`header.label`)}
            </h1>
            {/* Who this service is for: a limited trial for PA staff, the open
                source version being the one to adopt. */}
            <p className="mt-4">
              <Trans
                t={t}
                i18nKey="oidcOnly.intro"
                components={{ repoLink: <NewWindowLink href={REPOSITORY_URL} /> }}
              />
            </p>
            <p className="mt-4">{t(`oidcOnly.description`)}</p>
            <div className="mt-6">
              {termsAlreadyAccepted ? (
                <p className="text-sm leading-6">
                  <TermsAcceptanceText i18nKey="alreadyAccepted" />
                </p>
              ) : (
                <>
                  <div className="flex items-start">
                    <input
                      ref={termsCheckboxRef}
                      id="terms"
                      type="checkbox"
                      className="checkbox checkbox-primary"
                      checked={termsChecked}
                      aria-invalid={termsError}
                      aria-describedby={termsError ? "terms-error" : undefined}
                      onChange={(e) => {
                        setTermsChecked(e.target.checked);
                        if (e.target.checked) setTermsError(false);
                      }}
                    />
                    <label htmlFor="terms" className="ml-3 block text-sm leading-6">
                      <TermsAcceptanceText />
                    </label>
                  </div>
                  {termsError && (
                    <p id="terms-error" className="pl-4 text-error" role="alert">
                      {t(`oidcOnly.termsRequired`)}
                    </p>
                  )}
                </>
              )}
            </div>
            <div className="mt-8">
              <button
                type="button"
                className="btn btn-primary w-full"
                onClick={handleOidcOnlyLogin}
              >
                {t(`form.actions.oidc.label`)}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col justify-center px-4 py-12 sm:px-6 lg:flex-none lg:px-20 xl:px-24">
      <div className="mx-auto w-full  min-w-100 card bg-base-100 shadow-sm border border-base-200">
        <div className="card-body p-8">
          <div>
            <h1 className="text-2xl font-bold leading-9 tracking-tight text-content">
              {t(`header.label`)}
            </h1>
          </div>

          <div className="mt-10">
            <div>
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
                <div>
                  <label
                    htmlFor="email"
                    className="block text-sm font-medium leading-6"
                  >
                    {t(`form.fields.email.label`)}
                  </label>
                  <div className="mt-2 form-control">
                    <input
                      id="email"
                      type="email"
                      required
                      autoComplete="email"
                      className="input input-bordered w-full"
                      {...register("email", { required: true })}
                    />
                    {errors["email"] && (
                      <span className="text-error" role="alert">
                        {t(`form.fields.email.errors.required`)}
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="password"
                    className="block text-sm font-medium leading-6 text-content"
                  >
                    {t(`form.fields.password.label`)}
                  </label>
                  <div className="mt-2">
                    <input
                      id="password"
                      type="password"
                      required
                      autoComplete="current-password"
                      className="input input-bordered w-full"
                      {...register("password", { required: true })}
                    />
                    {errors["password"] && (
                      <span className="text-danger">
                        {" "}
                        {t(`form.fields.password.errors.required`)}
                      </span>
                    )}
                  </div>
                </div>

                {message && <p className="text-error" role="alert">{message}</p>}
                {unverifiedEmail && (
                  <div className="text-sm">
                    <button
                      type="button"
                      onClick={() => handleResend()}
                      className="link font-semibold link-primary"
                    >
                      {t(`form.actions.resend.label`)}
                    </button>
                    {resendInfo && (
                      <p
                        className={`mt-2 ${resendFailed ? "text-error" : "text-info"}`}
                      >
                        {resendInfo}
                      </p>
                    )}
                  </div>
                )}
                <div>
                  <button type="submit" className="btn btn-primary w-full">
                    {t(`form.actions.submit.label`)}
                  </button>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center"></div>

                  <div className="text-sm leading-6">
                    <button
                      type="button"
                      onClick={() => handleRecoverFlow()}
                      className="link font-semibold link-primary"
                    >
                      {t(`form.actions.recoverPassword.label`)}
                    </button>
                  </div>
                </div>
              </form>
            </div>

            <div className="mt-6">
              <button
                type="button"
                className="btn btn-outline btn-primary w-full"
                onClick={() => {
                  window.location.href = api.redirectToLoginOidc();
                }}
              >
                {t(`form.actions.oidc.label`)}
              </button>
            </div>
            <div className="mt-10">
              <div className="relative">
                <div
                  aria-hidden="true"
                  className="absolute inset-0 flex items-center"
                >
                  <div className="w-full border-t border-base-300" />
                </div>
                <div className="relative flex justify-center text-sm font-medium leading-6">
                  <span className="bg-base-100 px-6">{t(`bottom.label`)}</span>
                </div>
              </div>

              <div className="mt-6 ">
                <button
                  onClick={() => setLogin(false)}
                  className="btn btn-outline w-full"
                >
                  {t(`bottom.actions.signup.label`)}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default SignIn;
