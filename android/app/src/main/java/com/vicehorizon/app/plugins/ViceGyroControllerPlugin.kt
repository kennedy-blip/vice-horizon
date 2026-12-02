package com.vicehorizon.app.plugins

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.sqrt

/**
 * ViceGyroControllerPlugin — 200 Hz Native Android IMU Controller
 * Uses TYPE_GAME_ROTATION_VECTOR for zero-drift steering & helicopter cyclic tilt,
 * plus TYPE_LINEAR_ACCELERATION for stunt jump airtime & hard-landing detection.
 */
@CapacitorPlugin(name = "ViceGyroController")
class ViceGyroControllerPlugin : Plugin(), SensorEventListener {

    private var sensorManager: SensorManager? = null
    private var rotationSensor: Sensor? = null
    private var linearAccelSensor: Sensor? = null
    private var isStreaming = false

    private val rotationMatrix = FloatArray(9)
    private val orientationAngles = FloatArray(3)

    private var baselineRoll = 0f
    private var baselinePitch = 0f
    private var steeringDeadzone = 0.04f
    private var steeringSensitivity = 1.65f
    private var lastAirtimeMs = 0L
    private var inAir = false

    override fun load() {
        sensorManager = context.getSystemService(Context.SENSOR_SERVICE) as? SensorManager
        rotationSensor = sensorManager?.getDefaultSensor(Sensor.TYPE_GAME_ROTATION_VECTOR)
            ?: sensorManager?.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR)
        linearAccelSensor = sensorManager?.getDefaultSensor(Sensor.TYPE_LINEAR_ACCELERATION)
    }

    @PluginMethod
    fun startTelemetry(call: PluginCall) {
        val rateHz = call.getInt("samplingRateHz") ?: 200
        steeringDeadzone = (call.getFloat("deadzone") ?: 0.04f).coerceIn(0.0f, 0.25f)
        steeringSensitivity = (call.getFloat("sensitivity") ?: 1.65f).coerceIn(0.5f, 3.0f)

        val delayUs = (1_000_000 / rateHz.coerceIn(50, 200))
        val sm = sensorManager
        if (sm == null || rotationSensor == null) {
            val res = JSObject()
            res.put("active", false)
            res.put("reason", "GAME_ROTATION_VECTOR_UNAVAILABLE")
            call.resolve(res)
            return
        }

        sm.registerListener(this, rotationSensor, delayUs)
        linearAccelSensor?.let { sm.registerListener(this, it, delayUs) }
        isStreaming = true

        val res = JSObject()
        res.put("active", true)
        res.put("samplingRateHz", rateHz)
        res.put("sensorName", rotationSensor?.name ?: "Generic IMU")
        call.resolve(res)
    }

    @PluginMethod
    fun stopTelemetry(call: PluginCall) {
        if (isStreaming) {
            sensorManager?.unregisterListener(this)
            isStreaming = false
        }
        val res = JSObject()
        res.put("active", false)
        call.resolve(res)
    }

    @PluginMethod
    fun calibrateCenter(call: PluginCall) {
        baselinePitch = orientationAngles[1]
        baselineRoll = orientationAngles[2]
        val res = JSObject()
        res.put("calibrated", true)
        res.put("baselinePitch", baselinePitch.toDouble())
        res.put("baselineRoll", baselineRoll.toDouble())
        call.resolve(res)
    }

    override fun onSensorChanged(event: SensorEvent) {
        if (!isStreaming) return

        when (event.sensor.type) {
            Sensor.TYPE_GAME_ROTATION_VECTOR, Sensor.TYPE_ROTATION_VECTOR -> {
                SensorManager.getRotationMatrixFromVector(rotationMatrix, event.values)
                SensorManager.getOrientation(rotationMatrix, orientationAngles)

                val yaw = orientationAngles[0]
                val pitch = orientationAngles[1] - baselinePitch
                val roll = orientationAngles[2] - baselineRoll

                val rawSteer = if (abs(roll) < steeringDeadzone) 0f else roll * steeringSensitivity
                val steer = rawSteer.coerceIn(-1f, 1f)
                val cyclicPitch = (pitch * 1.4f).coerceIn(-1f, 1f)

                val payload = JSObject()
                payload.put("steer", steer.toDouble())
                payload.put("cyclicPitch", cyclicPitch.toDouble())
                payload.put("yaw", yaw.toDouble())
                payload.put("roll", roll.toDouble())
                payload.put("pitch", pitch.toDouble())
                payload.put("timestamp", event.timestamp)
                notifyListeners("gyroSteeringFrame", payload)
            }

            Sensor.TYPE_LINEAR_ACCELERATION -> {
                val ax = event.values[0]
                val ay = event.values[1]
                val az = event.values[2]
                val gForce = sqrt(ax * ax + ay * ay + az * az) / 9.80665f

                if (gForce < 0.22f && !inAir) {
                    inAir = true
                    lastAirtimeMs = System.currentTimeMillis()
                } else if (gForce > 1.35f && inAir) {
                    inAir = false
                    val airtimeMs = System.currentTimeMillis() - lastAirtimeMs
                    if (airtimeMs > 280L) {
                        val stunt = JSObject()
                        stunt.put("airtimeMs", airtimeMs)
                        stunt.put("landingG", gForce.toDouble())
                        notifyListeners("stuntAirtimeLanding", stunt)
                    }
                }
            }
        }
    }

    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) {
        // No-op: high-frequency game rotation vector self-stabilizes
    }

    override fun handleOnDestroy() {
        if (isStreaming) {
            sensorManager?.unregisterListener(this)
            isStreaming = false
        }
        super.handleOnDestroy()
    }
}
