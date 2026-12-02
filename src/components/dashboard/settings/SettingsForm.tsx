/* eslint-disable import/order */
import { useEffect, useState } from 'react';

import uploadCompanyLogo from '@/api/cloudinary';
import { changePassword, getApiErrorMessage, requestPasswordReset } from '@/api/password';
import makeProfile from '@/api/useProfileUpdate';
import { useAuth } from '@/context/AuthProvider';
import useForm from '@/hooks/useForm';
import { isValidDate, toDateInputValue } from '@/utils/constants';
import { useTranslation } from 'react-i18next';
import Swal from 'sweetalert2';

type FormStatus = { displayValidations: boolean, isValid: boolean, validationMsgs: Record<string, string> };
const FORM_STATUS_INITIAL_STATE: FormStatus = { displayValidations: false, isValid: false, validationMsgs: {} };
// Debe coincidir con MIN_PASSWORD_LENGTH del backend (authService)
const MIN_PASSWORD_LENGTH = 8;
const PASSWORD_INPUT_CLASS = 'rounded border-[#C4C4C4] border w-11/12';

function SettingsForm() {
  const { user: userAuth } = useAuth();
  const profile = userAuth?.user;
  const company = userAuth?.company;
  const updateProfileSync = makeProfile();

  const [formStatus, setFormStatus] = useState<FormStatus>(FORM_STATUS_INITIAL_STATE);
  const [isLoading, setIsLoading] = useState(false);
  const [isSendingReset, setIsSendingReset] = useState(false);
  const [showPasswordFields, setShowPasswordFields] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState('');
  const { t } = useTranslation();

  const initialForm = {
    firstName: profile?.firstName || '',
    lastName: profile?.lastName || '',
    scdLastName: profile?.scdLastName || '',
    email: profile?.email || '',
    phone: profile?.phone || '',
    birthDate: toDateInputValue(profile?.birthDate) || '',
    direction: company?.direction || '',
    logo: company?.logo || '',
    name: company?.name || '',
    phoneCompany: company?.phone || '',
    website: company?.website || '',
  };
  const {
    firstName, lastName, scdLastName, birthDate, direction, logo, name, phone, phoneCompany, website, email, handleInputChange, setFormError, reset,
  } = useForm(initialForm);

  const isFormValid = () => {
    let isValid = true;
    let validationMsgs = {};
    if (firstName === '') {
      validationMsgs = { ...validationMsgs, firstName: t('forms.required') as string };
      isValid = false;
    }
    if (lastName === '') {
      validationMsgs = { ...validationMsgs, lastName: t('forms.required') as string };
      isValid = false;
    }
    if (scdLastName === '') {
      validationMsgs = { ...validationMsgs, scdLastName: t('forms.required') as string };
      isValid = false;
    }
    if (birthDate === null || birthDate === undefined) {
      validationMsgs = { ...validationMsgs, birthDate: t('forms.required') as string };
      isValid = false;
    } else {
      isValidDate(birthDate.toString());
    }
    setFormStatus((prevState) => ({ ...prevState, isValid, validationMsgs }));
  };

  useEffect(() => {
    isFormValid();
  }, [firstName, lastName, scdLastName, birthDate]);

  useEffect(() => {}, [isLoading]);

  useEffect(() => {
    setLogoPreview(typeof logo === 'string' ? logo : '');
  }, [logo]);

  useEffect(() => {
    if (!logoFile) {
      return undefined;
    }

    const objectUrl = URL.createObjectURL(logoFile);
    setLogoPreview(objectUrl);

    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [logoFile]);

  const handleLogoChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    setLogoFile(file);
  };

  const closePasswordFields = () => {
    setShowPasswordFields(false);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPasswordError('');
  };

  // Cambio directo con sesión iniciada: PUT /auth/change-password
  const handleChangePassword = async () => {
    if (isChangingPassword) return;
    if (!currentPassword) {
      setPasswordError(t('passwordReset.currentRequired') as string);
      return;
    }
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setPasswordError(t('passwordReset.tooShort', { min: MIN_PASSWORD_LENGTH }) as string);
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError(t('passwordReset.mismatch') as string);
      return;
    }

    setPasswordError('');
    setIsChangingPassword(true);
    try {
      await changePassword(currentPassword, newPassword);
      closePasswordFields();
      Swal.fire({
        title: t('passwordReset.changeSuccess') as string,
        icon: 'success',
        confirmButtonText: t('forms.confirm') as string,
      });
    } catch (err) {
      setPasswordError(getApiErrorMessage(err, t('passwordReset.genericError')));
    } finally {
      setIsChangingPassword(false);
    }
  };

  // Enter dentro de los campos no debe enviar el formulario de perfil
  const handlePasswordKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleChangePassword();
    }
  };

  // Si no recuerda la actual: mismo flujo que "¿Olvidaste tu contraseña?" (enlace a /reset-password)
  const handleForgotPassword = async () => {
    const userEmail = String(email || '').trim();
    if (!userEmail || isSendingReset) return;

    const { isConfirmed } = await Swal.fire({
      title: t('forms.changePassword') as string,
      text: t('passwordReset.changeConfirm', { email: userEmail }) as string,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: t('passwordReset.sendLink') as string,
      cancelButtonText: t('passwordReset.cancel') as string,
    });
    if (!isConfirmed) return;

    setIsSendingReset(true);
    try {
      await requestPasswordReset(userEmail);
      Swal.fire({
        title: t('passwordReset.changeSentTitle') as string,
        text: t('passwordReset.changeSent', { email: userEmail }) as string,
        icon: 'success',
        confirmButtonText: t('forms.confirm') as string,
      });
    } catch (err) {
      Swal.fire({
        text: getApiErrorMessage(err, t('passwordReset.genericError')),
        icon: 'error',
        confirmButtonText: t('forms.confirm') as string,
      });
    } finally {
      setIsSendingReset(false);
    }
  };

  const handleOnSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!formStatus.isValid) {
      setFormStatus((prevState) => ({ ...prevState, displayValidations: true }));
      return;
    }
    setFormError('');
    setIsLoading(true);
    try {
      let logoURL = typeof logo === 'string' && logo ? logo : undefined;

      if (logoFile) {
        logoURL = await uploadCompanyLogo(logoFile);
      }

      const newProfile: Api.ProfileUser = {
        names: firstName,
        lastName: lastName || undefined,
        scdLastName: scdLastName || undefined,
        date: birthDate?.toString() || undefined,
        tel: phone || undefined,
        address: direction || undefined,
        logoURL,
        company: name || undefined,
        phone: phoneCompany || undefined,
        webSite: website || undefined,
      };

      await updateProfileSync.mutateAsync(newProfile);

      Swal.fire({
        title: t('forms.success') as string,
        icon: 'success',
        confirmButtonText: t('forms.confirm') as string,
      });
      setFormStatus(FORM_STATUS_INITIAL_STATE);
      setLogoFile(null);
      setLogoPreview(logoURL || '');
      reset();
    } catch (err) {
      const error = err as Error;
      setFormError(error.message);
    } finally {
      setIsLoading(false);
    }
  };
  return (
    <form action="" onSubmit={handleOnSubmit}>
      <div className="flex w-full">
        <div className="p-5 w-3/5 border-r-2 border-black">
          <h2 className="text-sm font-extrabold text-gray-400 mb-5">{t('forms.personalData')}</h2>
          <div className="flex w-full">
            <div className="form-group w-1/3 mb-5">
              <p className="font-bold mb-1 text-13">
                {t('forms.names')}
                {' '}
                <span className="text-red-400">*</span>
              </p>
              <input
                type="text"
                name="firstName"
                className="rounded  border-[#C4C4C4]  border w-11/12"
                onChange={(e) => handleInputChange(e.target)}
                value={firstName || ''}
              />
              {(formStatus?.displayValidations && formStatus?.validationMsgs?.firstName) && <p className="mt-1 p-1 text-red-50 bg-red-600 rounded-sm">{formStatus.validationMsgs.firstName}</p>}
            </div>
            <div className="form-group w-1/3 mb-5">
              <p className="font-bold mb-1 text-13">
                {t('forms.paternalSurname')}
                {' '}
                <span className="text-red-400">*</span>
              </p>
              <input
                type="text"
                name="lastName"
                className="rounded  border-[#C4C4C4]  border w-11/12"
                onChange={(e) => handleInputChange(e.target)}
                value={lastName || ''}
              />
              {(formStatus?.displayValidations && formStatus?.validationMsgs?.lastName) && <p className="mt-1 p-1 text-red-50 bg-red-600 rounded-sm">{formStatus.validationMsgs.lastName}</p>}
            </div>
            <div className="form-group w-1/3">
              <p className="font-bold mb-1 text-13">
                {t('forms.maternalSurname')}
                {' '}
                <span className="text-red-400">*</span>
              </p>
              <input
                type="text"
                name="scdLastName"
                className="rounded  border-[#C4C4C4]  border w-11/12"
                onChange={(e) => handleInputChange(e.target)}
                value={scdLastName || ''}
              />
              {(formStatus?.displayValidations && formStatus?.validationMsgs?.scdLastName) && <p className="mt-1 p-1 text-red-50 bg-red-600 rounded-sm">{formStatus.validationMsgs.scdLastName}</p>}
            </div>

          </div>
          <div className="flex w-full">
            <div className="form-group w-1/3">
              <p className="font-bold mb-1 text-13">
                {t('forms.birthDate')}
                {' '}
                <span className="text-red-400">*</span>
              </p>
              <input
                type="date"
                name="birthDate"
                className="rounded  border-[#C4C4C4]  border w-11/12"
                onChange={(e) => handleInputChange(e.target)}
                value={birthDate?.toString() || ''}
              />
              {(formStatus?.displayValidations && formStatus?.validationMsgs?.birthDate) && <p className="mt-1 p-1 text-red-50 bg-red-600 rounded-sm">{formStatus.validationMsgs.birthDate}</p>}
            </div>
            <div className="form-group w-1/3">
              <p className="font-bold mb-1 text-13">
                {t('forms.phone')}
                {' '}
              </p>
              <input
                type="tel"
                name="phone"
                className="rounded  border-[#C4C4C4]  border w-11/12"
                onChange={(e) => handleInputChange(e.target)}
                value={phone || ''}
              />
            </div>
            <div className="form-group w-1/3">
              <p className="font-bold mb-1 text-13">
                {t('forms.email')}
                {' '}
              </p>
              <input
                type="email"
                name="email"
                className="rounded  border-[#C4C4C4]  border w-11/12"
                onChange={(e) => handleInputChange(e.target)}
                value={email || ''}
                disabled
              />
            </div>
          </div>
          <div className=" w-full">
            <p className="text-13 font-bold mt-5">{t('forms.password')}</p>
            {!showPasswordFields ? (
              <button
                type="button"
                className="text-blue underline"
                onClick={() => setShowPasswordFields(true)}
              >
                {t('forms.changePassword')}
              </button>
            ) : (
              <div className="mt-2">
                <div className="flex w-full">
                  <div className="form-group w-1/3">
                    <p className="font-bold mb-1 text-13">{t('passwordReset.currentPassword')}</p>
                    <input
                      type="password"
                      name="currentPassword"
                      autoComplete="current-password"
                      className={PASSWORD_INPUT_CLASS}
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      onKeyDown={handlePasswordKeyDown}
                    />
                  </div>
                  <div className="form-group w-1/3">
                    <p className="font-bold mb-1 text-13">{t('passwordReset.newPassword')}</p>
                    <input
                      type="password"
                      name="newPassword"
                      autoComplete="new-password"
                      className={PASSWORD_INPUT_CLASS}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      onKeyDown={handlePasswordKeyDown}
                    />
                  </div>
                  <div className="form-group w-1/3">
                    <p className="font-bold mb-1 text-13">{t('passwordReset.confirmPassword')}</p>
                    <input
                      type="password"
                      name="confirmNewPassword"
                      autoComplete="new-password"
                      className={PASSWORD_INPUT_CLASS}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      onKeyDown={handlePasswordKeyDown}
                    />
                  </div>
                </div>
                {passwordError && <p className="mt-2 p-1 text-red-50 bg-red-600 rounded-sm">{passwordError}</p>}
                <div className="flex items-center gap-4 mt-3">
                  <button
                    type="button"
                    className="btn px-5"
                    onClick={handleChangePassword}
                    disabled={isChangingPassword}
                  >
                    {t('passwordReset.updatePassword')}
                  </button>
                  <button
                    type="button"
                    className="underline text-13"
                    onClick={closePasswordFields}
                    disabled={isChangingPassword}
                  >
                    {t('passwordReset.cancel')}
                  </button>
                  <button
                    type="button"
                    className="text-blue underline text-13 disabled:opacity-50"
                    onClick={handleForgotPassword}
                    disabled={isSendingReset || !email}
                  >
                    {t('passwordReset.forgotCurrent')}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
        <div className="p-5 w-2/5">
          <h2 className="text-sm font-extrabold text-gray-400 mb-5">{t('forms.professionalData')}</h2>
          <div className="w-full">
            <div className="form-group w-full mb-5">
              <p className="font-bold mb-1 text-13">
                {t('forms.company')}
                {' '}
              </p>
              <input
                type="text"
                name="name"
                className="rounded  border-[#C4C4C4]  border w-11/12"
                onChange={(e) => handleInputChange(e.target)}
                value={name || ''}
              />
            </div>
            <div className="flex w-full mb-5">
              <div className="form-group w-1/2">
                <p className="font-bold mb-1 text-13">
                  {t('forms.address')}
                  {' '}
                </p>
                <input
                  type="text"
                  name="direction"
                  className="rounded  border-[#C4C4C4]  border w-11/12"
                  onChange={(e) => handleInputChange(e.target)}
                  value={direction || ''}
                />
              </div>
              <div className="form-group w-1/2">
                <p className="font-bold mb-1 text-13">
                  {t('forms.phone')}
                  {' '}
                </p>
                <input
                  type="tel"
                  name="phoneCompany"
                  className="rounded  border-[#C4C4C4]  border w-11/12"
                  onChange={(e) => handleInputChange(e.target)}
                  value={phoneCompany || ''}
                />
              </div>
            </div>
            <div className="flex w-full mb-5">
              <div className="form-group w-1/2">
                <p className="font-bold mb-1 text-13">
                  {t('forms.website')}
                  {' '}
                </p>
                <input
                  type="text"
                  name="website"
                  className="rounded  border-[#C4C4C4]  border w-11/12"
                  onChange={(e) => handleInputChange(e.target)}
                  value={website || ''}
                />
              </div>
              <div className="form-group w-1/2">
                <p className="font-bold mb-1 text-13">
                  {t('forms.attachLogo')}
                  {' '}
                </p>
                <input
                  type="file"
                  name="logo"
                  className="rounded  border-[#C4C4C4]  border w-11/12"
                  onChange={handleLogoChange}
                  accept="image/*"
                />
                {logoPreview && (
                  <div className="mt-2">
                    <img src={logoPreview} alt="Logo" className="max-w-full h-20 object-contain" />
                  </div>
                )}
                <p className="text-13 mt-2">{t('forms.logoSize')}</p>
                <p className="text-13">{t('forms.logoType')}</p>
                <p className="text-13">{t('forms.logoDimensions')}</p>
              </div>
            </div>

          </div>
        </div>
      </div>
      <div className="m-5 mb-2 flex justify-center">
        <button type="submit" className="btn px-5" disabled={isLoading}>{t('forms.save')}</button>
      </div>
    </form>
  );
}
export default SettingsForm;
