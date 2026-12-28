import { useLocation, useNavigate, Link } from 'react-router-dom';
import React, { useState, useRef } from 'react';
import axios from '../api/axios';

const CODE_LENGTH = 6;

const OTP = () => {

    const navigate = useNavigate();
    const location = useLocation();
    const { email, pwd, firstName, lastName } = location.state || {};
    const [timerCount, setTimer] = useState(60); // Timer for OTP validity
    const [otpExpiry, setOtpExpiry] = useState(300); // 5 minutes (300 seconds) for OTP expiry
    const [otpExpired, setOtpExpired] = useState(false);
    const [sendCount, setSendCount] = useState(0); // restarts the expiry timer on resend
    const [OTPinput, setOTPinput] = useState(Array(CODE_LENGTH).fill(''));
    const [disabled, setDisable] = useState(true);
    const [success, setSuccess] = useState(false);

       // Create refs for each OTP input
    const otpRefs = useRef([]);

    function handleOTP() {
        if (disabled) return;

        const purpose = firstName ? 'register' : 'reset';
        axios.post(`${import.meta.env.VITE_BACKEND_URL}/send-code`, { email, purpose })
        .then(() => {
            setDisable(true);
            setTimer(60);
            setOtpExpiry(300);
            setOtpExpired(false);
            setOTPinput(Array(CODE_LENGTH).fill(''));
            setSendCount((count) => count + 1);
        })
        .catch(error => alert(error.response?.data?.message || 'Could not send a new code'));
    }

    async function verifyOTP() {
        if (otpExpired) {
            alert("OTP has expired. Please request a new one.");
            return;
        }
        const code = OTPinput.join("");
        if (code.length !== CODE_LENGTH) {
            alert(`Enter all ${CODE_LENGTH} digits of your code`);
            return;
        }

        try {
            if (!firstName) {
                const response = await axios.post(`${import.meta.env.VITE_BACKEND_URL}/verify-reset-code`, { email, code });
                navigate('/reset-password', { state: { email, resetToken: response.data.resetToken } });
            } else {
                await axios.post(`${import.meta.env.VITE_BACKEND_URL}/register`,
                    { email, pwd, firstName, lastName, code },
                    { withCredentials: true }
                );
                setSuccess(true);
            }
        } catch (error) {
            alert(error.response?.data?.message || 'Verification failed: ' + error.message);
        }
    }

    // Handle OTP input change with auto-navigation
    const handleOTPChange = (value, index) => {
        // Only allow digits
        if (!/^\d*$/.test(value)) return;
        
        const newOTP = [...OTPinput];
        newOTP[index] = value;
        setOTPinput(newOTP);
        
        // Move to next input if value is entered and not the last input
        if (value && index < CODE_LENGTH - 1) {
            otpRefs.current[index + 1]?.focus();
        }
    };

    // Handle backspace/delete key
    const handleOTPKeyDown = (e, index) => {
        if (e.key === 'Backspace') {
            // If current input is empty, move to previous input
            if (!OTPinput[index] && index > 0) {
                otpRefs.current[index - 1]?.focus();
            }
            // Clear current input
            const newOTP = [...OTPinput];
            newOTP[index] = '';
            setOTPinput(newOTP);
        }
    };

    React.useEffect(() => {
        let interval = setInterval(() => {
            setTimer((lastTimerCount) => {
                lastTimerCount <= 1 && clearInterval(interval);
                if (lastTimerCount <= 1) setDisable(false);
                if (lastTimerCount <= 0) return lastTimerCount;
                return lastTimerCount - 1;
            });
            }, 1000); //each count lasts for a second
            //cleanup the interval on complete
            return () => clearInterval(interval);
    }, [disabled]);

    // Timer for OTP expiry (5 minutes)
    React.useEffect(() => {
        let expiryInterval = setInterval(() => {
            setOtpExpiry((lastExpiryCount) => {
                if (lastExpiryCount <= 1) {
                    setOtpExpired(true);
                    clearInterval(expiryInterval);
                    return 0;
                }
                return lastExpiryCount - 1;
            });
        }, 1000);
        return () => clearInterval(expiryInterval);
    }, [sendCount]);

    const formatTime = (seconds) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

 return (
    <>
        {success ? (
            <section className="flex min-h-full flex-col justify-center px-6 py-12 lg:px-8 text-center bg-[#EEFCFF]">
              <h1 className="text-3xl staatliches text-black">Success!</h1>
              <p className="mt-4 text-blue-500 text-2xl staatliches underline mb-8 hover:text-blue-300">
                <Link to='/login'>Sign In</Link>
              </p>

              <img
              src="../../img/dog-smile.gif"
              alt="Happy Dog"
              className="mx-auto object-cover mb-24"
            />
            </section>
          ) : (

          
      <div className="flex flex-col justify-center px-6 py-12 lg:px-8 bg-[#EEFCFF] min-h-full">
        <div className="sm:mx-auto sm:w-full sm:max-w-sm">
          <h2 className="text-center text-4xl staatliches tracking-wide text-black mb-4">
            Email Verification
          </h2>

          <p className="text-center text-gray-700 mb-2 staatliches tracking-wider">
            We have sent a {CODE_LENGTH}-digit code to <span className="semibold">{email}</span>.
          </p>

          <p className="text-center text-2xl text-red-500 mb-2 staatliches tracking-wider">
            Double check your spam/junk folder for the email!
          </p>

          {otpExpired ? (
            <p className="text-center text-red-500 staatliches tracking-wide mb-4">
              Your OTP has expired. Please request a new one.
            </p>
          ) : (
            <p
              className={`text-center staatliches tracking-wider mb-4 ${
                otpExpiry <= 60 ? "text-red-500" : "text-orange-500"
              }`}
            >
              Code expires in: {formatTime(otpExpiry)}
            </p>
          )}

          {/* Enhanced OTP Inputs with Auto-Navigation */}
          <div className="flex justify-center gap-2 mb-6">
            {Array.from({ length: CODE_LENGTH }, (_, index) => (
              <input
                key={index}
                ref={(el) => (otpRefs.current[index] = el)}
                maxLength="1"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={OTPinput[index] || ''}
                className="w-11 h-12 text-center text-xl border border-gray-300 rounded-md bg-black/5 text-black focus:outline-indigo-500"
                onChange={(e) => handleOTPChange(e.target.value, index)}
                onKeyDown={(e) => handleOTPKeyDown(e, index)}
              />
            ))}
          </div>

          {/* Buttons */}
          <div className="space-y-4">
            <button
              onClick={verifyOTP}
              className="w-full flex justify-center rounded-md bg-blue-500 px-3 py-2 text-lg tracking-wider staatliches text-white hover:bg-blue-400 focus:outline-2 focus:outline-blue-500"
            >
              Verify Account
            </button>

            <button
              onClick={handleOTP}
              disabled={disabled && !otpExpired}
              className={`w-full flex justify-center rounded-md px-3 py-2 text-lg tracking-wider staatliches text-white mb-32 ${
                disabled && !otpExpired
                  ? "bg-gray-300 cursor-not-allowed"
                  : "bg-blue-500 hover:bg-blue-400"
              }`}
            >

              {otpExpired
                ? "Get New Code"
                : disabled
                ? `Resend OTP in ${timerCount}s`
                : "Resend OTP"}
                </button>
          </div>
        </div>
      </div>
      )}
    </>
);
}

export default OTP;