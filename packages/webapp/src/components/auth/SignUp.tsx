import { zodResolver } from "@hookform/resolvers/zod";
import type { TFunction } from "i18next";
import { useState } from "react";
import { Controller, useForm, type Resolver } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { z as zod } from "zod";
import * as api from "../../lib/api";
import { broadcastAuth } from "../../lib/authChannel";
import { useUserStore } from "../../lib/store/user_store";
import { markTermsAccepted } from "../../lib/termsAcceptance";
import { HOME_ROUTE } from "../../router";
import { getPasswordSchema } from "./passwordRules";
import PaCombobox from "./PaCombobox";
import PasswordRequirements from "./PasswordRequirements";
import TermsAcceptanceText from "./TermsAcceptanceText";

const getSignupSchema = (
  z: typeof zod,
  t: TFunction<"translation", undefined>,
  withPassword: boolean,
) => {
  const baseSchema = z.object({
    email: z.string().email({ message: "Invalid email address" }),
    // Obbligatoria sul form anche se il modello utente la tiene opzionale: un
    // ente di IndicePA scelto dall'elenco, "<codice IPA>#<denominazione>".
    pa: z
      .string()
      .regex(/^[A-Za-z0-9_]{1,32}#.+/, { message: t(`form.fields.pa.errors.required`) }),
    policyAcknologment: z.boolean().refine((val) => val === true, {
      message: t(`form.fields.policyAcknologment.errors.mustAccept`),
    }),
  });
  // SPID/CIE-only signup: the account has no password.
  if (!withPassword) return baseSchema;

  const passwordSchema = getPasswordSchema(z, t);
  return baseSchema
    .extend({
      password: passwordSchema,
      confirmPassword: passwordSchema,
    })
    .refine((data) => data.password === data.confirmPassword, {
      message: t(`form.errors.passwordDontMatch`),
      path: ["confirmPassword"],
    });
};

type SignupFormValues = {
  email: string;
  pa: string;
  policyAcknologment: boolean;
  password?: string;
  confirmPassword?: string;
};

function SignUp({
  setLogin,
  handleRegistered,
  oidc,
}: {
  setLogin?: (login: boolean) => void;
  handleRegistered?: () => void;
  // When present the form runs in OIDC mode: it completes signup against the
  // server-side OIDC session (`sub`) and logs the user in directly. The email is
  // already verified (from the identity provider or the code step) and read-only.
  oidc?: { email: string };
}) {
  const navigate = useNavigate();
  const { setUser } = useUserStore();
  const { t } = useTranslation("components", {
    keyPrefix: "components.auth.signup",
  });
  const { t: tToggle } = useTranslation("components", {
    keyPrefix: "components.auth.passwordToggle",
  });
  const [message, setMessage] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  // Password fields are dropped only for OIDC signup on a SPID/CIE-only instance;
  // the plain email/password form is never rendered there (see AuthPage).
  const withPassword = !oidc || api.isPasswordAuthEnabled();
  const signupSchema = getSignupSchema(zod, t, withPassword);
  const {
    register,
    handleSubmit,
    watch,
    control,
    formState: { errors },
  } = useForm<SignupFormValues>({
    resolver: zodResolver(signupSchema) as Resolver<SignupFormValues>,
    defaultValues: { email: oidc?.email ?? "", pa: "" },
  });

  const onSubmit = async (submittedData: any) => {
    setMessage("");
    try {
      const { email, password, pa } = submittedData;

      if (oidc) {
        const result = await api.oidcSignup({ password, pa });
        if (result?.auth) {
          markTermsAccepted();
          const user = await api.getUser();
          setUser(user);
          broadcastAuth("login"); // let other open tabs pick up the new session
          navigate(HOME_ROUTE);
        } else {
          setMessage(t("form.errors.generic"));
        }
        return;
      }

      const result = await api.register({ email, password, pa });
      if (result?.uid) {
        markTermsAccepted();
        handleRegistered?.();
      } else {
        setMessage(t("form.errors.generic"));
      }
    } catch (error) {
      console.log("error", error);
      setMessage(api.getErrorMessage(error));
    }
  };

  return (
    <div className="flex flex-1 flex-col justify-center px-4 py-12 sm:px-6 lg:flex-none lg:px-20 xl:px-24">
      <div className="mx-auto w-full  min-w-sm max-w-lg card bg-base-100 shadow-sm border border-base-200">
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
                      {...register("email", { required: true })}
                      type="email"
                      required
                      readOnly={!!oidc}
                      autoComplete="email"
                      aria-describedby={oidc ? undefined : "email-hint"}
                      className="input input-bordered w-full"
                    />
                    {/* SPID/CIE: the address was already confirmed in the
                        previous step, which carries the same guidance */}
                    {!oidc && (
                      <p id="email-hint" className="text-sm text-base-content/70 mt-1">
                        {t(`form.fields.email.hint`)}
                      </p>
                    )}
                    {errors["email"] && (
                      <p className="text-error" role="alert">
                        {t(`form.fields.email.errors.required`)}
                      </p>
                    )}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="pa"
                    className="block text-sm font-medium leading-6"
                  >
                    {t(`form.fields.pa.label`)}
                  </label>
                  <div className="mt-2 form-control">
                    <Controller
                      name="pa"
                      control={control}
                      render={({ field }) => (
                        <PaCombobox
                          id="pa"
                          value={field.value}
                          onChange={field.onChange}
                          onBlur={field.onBlur}
                          inputRef={field.ref}
                          invalid={!!errors["pa"]}
                          describedBy={errors["pa"] ? "pa-hint pa-error" : "pa-hint"}
                        />
                      )}
                    />
                    <p id="pa-hint" className="text-sm text-base-content/70 mt-1">
                      {t(`form.fields.pa.hint`)}
                    </p>
                    {errors["pa"] && (
                      <p id="pa-error" className="text-error" role="alert">
                        {errors["pa"].message}
                      </p>
                    )}
                  </div>
                </div>

                {withPassword && (
                  <>
                    <div>
                      <label
                        htmlFor="password"
                        className="block text-sm font-medium leading-6 text-content"
                      >
                        {t(`form.fields.password.label`)}
                      </label>
                      <div className="mt-2">
                        <div className="relative">
                          <input
                            id="hs-toggle-password"
                            type={showPassword ? "text" : "password"}
                            placeholder={t(`form.fields.password.placeholder`)}
                            className="input input-bordered w-full"
                            {...register("password")}
                            onFocus={() => setPasswordFocused(true)}
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute inset-y-0 end-0 flex items-center z-20 px-3 cursor-pointer text-content rounded-e-md focus:text-primary"
                            aria-label={showPassword ? tToggle("hide") : tToggle("show")}
                            aria-pressed={showPassword}
                          >
                            <svg
                              aria-hidden="true"
                              className="shrink-0 size-3.5"
                              width="24"
                              height="24"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              stroke-width="2"
                              stroke-linecap="round"
                              stroke-linejoin="round"
                            >
                              <path
                                className={"block"}
                                d="M9.88 9.88a3 3 0 1 0 4.24 4.24"
                              ></path>
                              <path
                                className={"block"}
                                d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"
                              ></path>
                              <path
                                className={"block"}
                                d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"
                              ></path>
                              <line
                                className={showPassword ? "hidden" : "block"}
                                x1="2"
                                x2="22"
                                y1="2"
                                y2="22"
                              ></line>
                              <path
                                className={"block"}
                                d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"
                              ></path>
                              <circle
                                className={"block"}
                                cx="12"
                                cy="12"
                                r="3"
                              ></circle>
                            </svg>
                          </button>
                        </div>
                        {/* <input
                        id='password'
                        type='password'
                        placeholder='new password'
                        className='w-full rounded-md'
                        {...register('password')}
                      /> */}
                        <PasswordRequirements
                          password={watch("password") ?? ""}
                          visible={passwordFocused}
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="confirm-password"
                        className="block text-sm font-medium leading-6 text-content"
                      >
                        {t(`form.fields.confirmPassword.label`)}
                      </label>
                      <div className="mt-2">
                        <input
                          id="confirm-password"
                          type="password"
                          className="input input-bordered w-full"
                          placeholder=""
                          {...register("confirmPassword")}
                        />
                        {errors["confirmPassword"] && (
                          <p className="text-error" role="alert">
                            {errors["confirmPassword"].message}
                          </p>
                        )}
                      </div>
                    </div>
                  </>
                )}

                <div>
                  <div className="flex items-start">
                    <input
                      id="policy"
                      type="checkbox"
                      className="checkbox checkbox-primary"
                      {...register("policyAcknologment", { required: true })}
                    />
                    <label
                      htmlFor="policy"
                      className="ml-3 block text-sm leading-6 "
                    >
                      <TermsAcceptanceText />
                    </label>
                  </div>
                  {errors["policyAcknologment"] && (
                    <p className="pl-4 text-error" role="alert">
                      {errors["policyAcknologment"].message}
                    </p>
                  )}
                </div>

                {message && <p className="text-error" role="alert">{message}</p>}
                <div>
                  <button type="submit" className="btn btn-primary w-full">
                    {t(`form.actions.submit.label`)}
                  </button>
                </div>
              </form>
              {setLogin && (
                <div className="text-sm leading-6 my-4">
                  {t(`bottom.label`)} &nbsp;
                  <button
                    type="button"
                    onClick={() => setLogin(true)}
                    className="link font-semibold text-primary"
                  >
                    {t(`bottom.actions.signin.label`)}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* <div className='mt-10'>
            <div className='relative'>
              <div
                aria-hidden='true'
                className='absolute inset-0 flex items-center'
              >
                <div className='w-full border-t border-gray-200' />
              </div>
              <div className='relative flex justify-center text-sm font-medium leading-6'>
                <span className='bg-white px-6'>Or continue with</span>
              </div>
            </div>

            <div className='mt-6  grid grid-cols-2 gap-4'>
              <a href='#' className='btn btn-outline btn-primary w-full'>
                SPID
              </a>
              <a href='#' className='btn btn-outline btn-primary w-full'>
                CIE
              </a>
            </div>
          </div> */}
        </div>
      </div>
    </div>
  );
}

export default SignUp;
