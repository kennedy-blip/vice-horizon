package com.vicehorizon.app.plugins

import android.content.Context
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

/**
 * ViceTactileHapticPlugin — Native Android Waveform Haptics
 * Synthesizes V10 exhaust rumble, nitrous kick, curb/crash impact,
 * and police siren pulse waveforms via VibrationEffect.createWaveform.
 */
@CapacitorPlugin(name = "ViceTactileHaptic")
class ViceTactileHapticPlugin : Plugin() {

    private var vibrator: Vibrator? = null

    override fun load() {
        vibrator = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            val vm = context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager
            vm?.defaultVibrator
        } else {
            @Suppress("DEPRECATION")
            context.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
        }
    }

    @PluginMethod
    fun triggerEffect(call: PluginCall) {
        val preset = call.getString("preset") ?: "curb_hit"
        val intensity = (call.getFloat("intensity") ?: 0.8f).coerceIn(0.1f, 1.0f)

        val vib = vibrator
        if (vib == null || !vib.hasVibrator()) {
            val res = JSObject()
            res.put("triggered", false)
            res.put("reason", "NO_VIBRATOR_HARDWARE")
            call.resolve(res)
            return
        }

        val (timings, amplitudes) = when (preset) {
            "v10_exhaust_rumble" -> Pair(
                longArrayOf(0, 35, 25, 35, 25, 50),
                intArrayOf(0, scaleAmp(120, intensity), 0, scaleAmp(140, intensity), 0, scaleAmp(165, intensity))
            )
            "nitro_kick" -> Pair(
                longArrayOf(0, 80, 20, 140, 30, 90),
                intArrayOf(0, scaleAmp(220, intensity), 0, scaleAmp(255, intensity), 0, scaleAmp(180, intensity))
            )
            "crash_impact" -> Pair(
                longArrayOf(0, 120, 35, 70),
                intArrayOf(0, scaleAmp(255, intensity), 0, scaleAmp(160, intensity))
            )
            "police_siren_pulse" -> Pair(
                longArrayOf(0, 60, 80, 60, 80),
                intArrayOf(0, scaleAmp(145, intensity), 0, scaleAmp(190, intensity), 0)
            )
            else -> Pair(
                longArrayOf(0, 45),
                intArrayOf(0, scaleAmp(150, intensity))
            )
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val effect = VibrationEffect.createWaveform(timings, amplitudes, -1)
            vib.vibrate(effect)
        } else {
            @Suppress("DEPRECATION")
            vib.vibrate(timings, -1)
        }

        val res = JSObject()
        res.put("triggered", true)
        res.put("preset", preset)
        res.put("intensity", intensity.toDouble())
        call.resolve(res)
    }

    @PluginMethod
    fun stopAll(call: PluginCall) {
        vibrator?.cancel()
        val res = JSObject()
        res.put("stopped", true)
        call.resolve(res)
    }

    private fun scaleAmp(base: Int, intensity: Float): Int {
        return (base * intensity).toInt().coerceIn(1, 255)
    }
}
