package com.regalaria.app

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.Intent
import android.net.Uri
import android.provider.MediaStore
import android.webkit.ValueCallback
import android.webkit.WebChromeClient.FileChooserParams
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts.StartActivityForResult
import androidx.core.content.FileProvider
import java.io.File

/** Los campos de archivo de la web: fotos de la galeria o de la camara, y planillas. */
class FilePicker(private val activity: ComponentActivity) {
    private var callback: ValueCallback<Array<Uri>>? = null
    private var photo: File? = null

    private val launcher = activity.registerForActivityResult(StartActivityForResult()) { result ->
        val data = result.data
        val taken = photo?.takeIf { it.length() > 0 }
        val uris = when {
            result.resultCode != Activity.RESULT_OK -> null
            data?.clipData != null -> data.clipData?.let { clip ->
                Array(clip.itemCount) { clip.getItemAt(it).uri }
            }
            data?.data != null -> data.data?.let { arrayOf(it) }
            taken != null -> arrayOf(uriFor(taken))
            else -> null
        }
        // Sin respuesta, el campo de la web queda trabado: siempre hay que contestar
        callback?.onReceiveValue(uris?.filterNotNull()?.toTypedArray())
        callback = null
        photo = null
    }

    fun open(params: FileChooserParams, onResult: ValueCallback<Array<Uri>>): Boolean {
        callback?.onReceiveValue(null)
        callback = onResult
        val types = params.acceptTypes.flatMap { it.split(",") }.map { it.trim() }.filter { it.isNotEmpty() }
        val images = types.isNotEmpty() && types.all { it.startsWith("image/") }
        val pick = Intent(Intent.ACTION_GET_CONTENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            // Cada telefono le pone un tipo distinto a los .csv: se deja elegir y la web valida
            type = if (images) "image/*" else "*/*"
            if (images) putExtra(Intent.EXTRA_MIME_TYPES, types.toTypedArray())
            putExtra(Intent.EXTRA_ALLOW_MULTIPLE, params.mode == FileChooserParams.MODE_OPEN_MULTIPLE)
        }
        val title = activity.getString(if (images) R.string.choose_photo else R.string.choose_file)
        val chooser = Intent.createChooser(pick, title)
        if (images) camera()?.let { chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, arrayOf(it)) }
        return try {
            launcher.launch(chooser)
            true
        } catch (_: ActivityNotFoundException) {
            callback = null
            false
        }
    }

    private fun camera(): Intent? {
        val intent = Intent(MediaStore.ACTION_IMAGE_CAPTURE)
        if (intent.resolveActivity(activity.packageManager) == null) return null
        val folder = File(activity.cacheDir, "camara").apply { mkdirs() }
        // Las fotos anteriores ya se subieron
        folder.listFiles()?.forEach { it.delete() }
        val file = File(folder, "foto-${System.currentTimeMillis()}.jpg")
        photo = file
        val uri = uriFor(file)
        return intent.apply {
            putExtra(MediaStore.EXTRA_OUTPUT, uri)
            clipData = ClipData.newRawUri(null, uri)
            addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
    }

    private fun uriFor(file: File) = FileProvider.getUriForFile(activity, "${activity.packageName}.files", file)
}
